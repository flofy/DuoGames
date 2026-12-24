<script>
  import { onMount, onDestroy, tick } from 'svelte';
  import { sfx } from '../lib/sfx.svelte.js';
  import LoveLetterArt from './LoveLetterArt.svelte';
  import LoveLetterCard from './LoveLetterCard.svelte';
  import Burger from '../lib/Burger.svelte';
  import { CARD_INFO, TARGET_CARDS, createGame, drawForTurn, playCard, chooseBotAction, forcedCard, legalTargets, autoTarget, tokensToWin, initialDrawPileSize, eliminationTitle } from '../lib/loveLetter.js';

  let { mode = '1p', onexit = () => {} } = $props();
  let playerCount = $state(3);
  let humanCount = $state(mode === '2p' ? 2 : 1);
  let difficulty = $state('normal');
  let game = $state(null);
  let selected = $state(null);
  let privateReady = $state(false);
  let target = $state(null);
  let guess = $state('princess');
  let showCardGuide = $state(false);
  let zoomedGuideCard = $state(null);
  let guideSwipeStart = null;
  const guideCards = Object.entries(CARD_INFO).sort((a, b) => a[1].value - b[1].value);
  let zoomedPlayedCard = $state(null);
  let toast = $state(null);
  let eliminationNotice = $state(null);
  let priestReveal = $state(null);
  let revealTimer;
  let lastPlayed = $state(null);
  let reducedMotion = $state(false);
  let seenEventId = 0;
  const TURN_DURATION_MS = 30_000;
  let timer;
  let toastTimer;
  let turnClockTimer;
  let turnClockDeadline = 0;
  let turnClockRemaining = TURN_DURATION_MS;
  let turnClockRunning = $state(false);
  let turnClockExpired = $state(false);
  let botReading = $state(null);
  let botReadingTimer;
  let botReadingDeadline = 0;
  let botReadingRemaining = TURN_DURATION_MS;
  let botReadingRunning = $state(false);
  let fastForwardBots = $state(false);

  // Keep viewport notifications outside the standalone game's overflow container.
  function portal(node) {
    document.body.appendChild(node);
    return { destroy() { node.remove(); } };
  }

  const current = $derived(game?.players[game.current]);
  const bot = $derived(current?.type === 'bot');
  const multipleHumans = $derived((game?.players.filter((player) => player.type === 'human' && player.alive).length ?? 0) > 1);
  const forced = $derived(current ? forcedCard(current.hand) : -1);
  const targets = $derived(game && selected ? legalTargets(game, game.current, selected.type === 'prince') : []);
  const needsTarget = $derived(Boolean(selected && ['guard', 'priest', 'baron', 'prince', 'king'].includes(selected.type) && targets.length));
  const matchWinner = $derived(game?.players.find((player) => player.tokens >= tokensToWin(game.players.length)));
  const spectatingBots = $derived(Boolean(game && !game.result && !matchWinner && game.players.filter((player) => player.type === 'human').every((player) => !player.alive) && game.players.some((player) => player.type === 'bot' && player.alive)));
  const winnerCard = $derived(game?.result ? Object.keys(CARD_INFO).find((type) => CARD_INFO[type].value === game.result.value) : null);
  const playerLastCards = $derived(game?.players.map((_, index) => game.events.slice().reverse().find((event) => event.actor === index && event.card)) ?? []);
  const matchWinnerTitle = $derived(matchWinner ? (matchWinner.type === 'human' ? 'Tu remportes la partie !' : `${matchWinner.name} remporte la partie !`) : '');
  const roundWinnerTitle = $derived(game?.result ? (() => {
    const winners = game.result.winners.map((index) => game.players[index]);
    if (winners.length === 1 && winners[0].type === 'human') return 'Tu remportes la manche';
    if (winners.length === 1) return `${winners[0].name} remporte la manche`;
    const humanWinners = winners.filter((player) => player.type === 'human');
    const otherWinners = winners.filter((player) => player.type !== 'human').map((player) => player.name);
    if (humanWinners.length) return otherWinners.length ? `Vous partagez la victoire avec ${otherWinners.join(' & ')}` : 'Vous partagez la victoire';
    return `${winners.map((player) => player.name).join(' & ')} remportent la manche`;
  })() : 'Fin de manche');

  $effect(() => {
    const latest = game?.events?.[game.events.length - 1];
    if (!latest || latest.id <= seenEventId) return;
    seenEventId = latest.id;
    if (latest.kind === 'turn') return;
    if (latest.card) lastPlayed = latest;
    toast = latest;
    clearTimeout(toastTimer);
    const actorType = latest.actor !== null && latest.actor !== undefined ? game.players[latest.actor]?.type : null;
    if (actorType !== 'bot' || game.result || matchWinner) {
      toastTimer = setTimeout(() => { toast = null; }, 2600);
    } else {
      toastTimer = undefined;
    }
  });

  $effect(() => {
    const selector = zoomedGuideCard
      ? '.guide-zoom'
      : zoomedPlayedCard
        ? '.played-card-zoom'
        : showCardGuide
        ? '.guide-dialog'
        : eliminationNotice
          ? '.elimination-dialog'
          : priestReveal
            ? '.priest-reveal-dialog'
            : game && !game.result && !bot && game.phase === 'play'
              ? privateReady ? '.private-turn-screen' : multipleHumans ? '.private-handoff' : null
              : game?.result
                ? '.round-result-page'
                : null;
    if (!selector) return;
    tick().then(() => {
      document.querySelector(`${selector} button:not(:disabled), ${selector} select:not(:disabled)`)?.focus();
    });
  });

  onMount(() => {
    reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    document.body.classList.add('love-letter-active');
    return () => document.body.classList.remove('love-letter-active');
  });

  function clearTurnClock() {
    clearTimeout(turnClockTimer);
    turnClockTimer = undefined;
    turnClockDeadline = 0;
    turnClockRemaining = TURN_DURATION_MS;
    turnClockRunning = false;
    turnClockExpired = false;
  }

  function expireTurnClock() {
    turnClockTimer = undefined;
    turnClockRemaining = 0;
    turnClockRunning = false;
    turnClockExpired = true;
  }

  function startTurnClock() {
    clearTimeout(turnClockTimer);
    turnClockRemaining = TURN_DURATION_MS;
    turnClockExpired = false;
    turnClockDeadline = Date.now() + turnClockRemaining;
    turnClockRunning = true;
    turnClockTimer = setTimeout(expireTurnClock, turnClockRemaining);
  }

  function pauseTurnClock() {
    if (!turnClockRunning) return;
    turnClockRemaining = Math.max(0, turnClockDeadline - Date.now());
    clearTimeout(turnClockTimer);
    turnClockTimer = undefined;
    turnClockRunning = false;
    if (turnClockRemaining === 0) turnClockExpired = true;
  }

  function resumeTurnClock() {
    if (!game || game.phase !== 'play' || bot || selected || turnClockRunning || turnClockExpired || turnClockRemaining <= 0) return;
    turnClockDeadline = Date.now() + turnClockRemaining;
    turnClockRunning = true;
    turnClockTimer = setTimeout(expireTurnClock, turnClockRemaining);
  }

  function startBotReading(playerIndex) {
    clearTimeout(botReadingTimer);
    botReading = { playerIndex };
    botReadingRemaining = fastForwardBots ? 900 : TURN_DURATION_MS;
    botReadingDeadline = Date.now() + botReadingRemaining;
    botReadingRunning = true;
    botReadingTimer = setTimeout(finishBotReading, botReadingRemaining);
  }

  function finishBotReading() {
    botReadingTimer = undefined;
    clearTimeout(toastTimer);
    toastTimer = undefined;
    toast = null;
    botReading = null;
    botReadingRunning = false;
    botReadingRemaining = TURN_DURATION_MS;
    schedule();
  }

  function pauseBotReading() {
    if (!botReading || !botReadingRunning) return;
    botReadingRemaining = Math.max(0, botReadingDeadline - Date.now());
    clearTimeout(botReadingTimer);
    botReadingTimer = undefined;
    botReadingRunning = false;
  }

  function resumeBotReading() {
    if (!botReading || botReadingRunning || zoomedPlayedCard) return;
    if (botReadingRemaining <= 0) { finishBotReading(); return; }
    botReadingDeadline = Date.now() + botReadingRemaining;
    botReadingRunning = true;
    botReadingTimer = setTimeout(finishBotReading, botReadingRemaining);
  }

  function fastForwardToEnd() {
    if (!spectatingBots) return;
    fastForwardBots = true;
    clearTimeout(timer);
    timer = undefined;
    if (botReading) {
      botReadingRemaining = Math.min(botReadingRemaining, 900);
      botReadingDeadline = Date.now() + botReadingRemaining;
      botReadingRunning = true;
      clearTimeout(botReadingTimer);
      botReadingTimer = setTimeout(finishBotReading, botReadingRemaining);
    } else schedule();
  }

  function advanceAfterBot() {
    clearTimeout(botReadingTimer);
    botReadingTimer = undefined;
    clearTimeout(toastTimer);
    toastTimer = undefined;
    toast = null;
    botReading = null;
    botReadingRunning = false;
    botReadingRemaining = TURN_DURATION_MS;
    schedule();
  }

  function start() {
    clearTimeout(timer);
    clearTurnClock();
    clearTimeout(botReadingTimer);
    botReading = null;
    botReadingRunning = false;
    fastForwardBots = false;
    clearTimeout(toastTimer);
    toast = null;
    eliminationNotice = null;
    priestReveal = null;
    clearTimeout(revealTimer);
    lastPlayed = null;
    seenEventId = 0;
    fastForwardBots = false;
    privateReady = false;
    game = createGame({ playerCount, humanCount, difficulty });
    selected = null;
    target = null;
    if (game.players[game.current].type === 'bot') runBot();
    else {
      game = drawForTurn(game);
      privateReady = game.players.filter((player) => player.type === 'human' && player.alive).length <= 1;
      if (privateReady) startTurnClock();
    }
  }

  function restart() {
    clearTimeout(timer);
    clearTurnClock();
    clearTimeout(botReadingTimer);
    botReading = null;
    botReadingRunning = false;
    clearTimeout(toastTimer);
    toast = null;
    eliminationNotice = null;
    priestReveal = null;
    clearTimeout(revealTimer);
    lastPlayed = null;
    game = null;
    selected = null;
    target = null;
    privateReady = false;
  }

  function nextRound() {
    const previous = game;
    const next = createGame({
      playerCount: previous.players.length,
      humanCount: previous.players.filter((player) => player.type === 'human').length,
      difficulty
    });
    next.players.forEach((player, index) => player.tokens = previous.players[index]?.tokens ?? 0);
    next.round = previous.round + 1;
    seenEventId = 0;
    lastPlayed = null;
    fastForwardBots = false;
    clearTurnClock();
    clearTimeout(botReadingTimer);
    botReading = null;
    botReadingRunning = false;
    toast = null;
    eliminationNotice = null;
    priestReveal = null;
    clearTimeout(revealTimer);
    game = next;
    selected = null;
    target = null;
    privateReady = false;
    if (game.players[game.current].type === 'bot') runBot();
    else {
      game = drawForTurn(game);
      privateReady = game.players.filter((player) => player.type === 'human' && player.alive).length <= 1;
      if (privateReady) startTurnClock();
    }
  }

  function schedule() {
    clearTimeout(botReadingTimer);
    botReading = null;
    botReadingRunning = false;
    clearTurnClock();
    if (!game || game.result || matchWinner) return;
    if (game.players[game.current].type === 'bot') runBot();
    else {
      game = drawForTurn(game);
      selected = null;
      target = null;
      privateReady = game.players.filter((player) => player.type === 'human' && player.alive).length <= 1;
      if (privateReady) startTurnClock();
    }
  }

  function apply(card, options = {}) {
    if (!card || !game || game.phase !== 'play') return;
    const actingPlayerIndex = game.current;
    const actingPlayerType = current?.type;
    const previousEventCount = game.events?.length ?? 0;
    const revealedType = card.type === 'priest' && options.target !== null && options.target !== undefined
      ? game.players[options.target]?.hand[0]?.type ?? null : null;
    const revealForHuman = card.type === 'priest' && current?.type === 'human' && revealedType;
    game = playCard(game, card.id, options);
    const actionEvent = game.events?.slice(previousEventCount).find((event) => event.card);
    if (actionEvent) {
      lastPlayed = actionEvent;
      if (actionEvent.kind === 'elimination' && game.players[actionEvent.target]?.type === 'human') {
        eliminationNotice = { player: game.players[actionEvent.target].name, message: actionEvent.message, card: actionEvent.card };
      }
      seenEventId = Math.max(seenEventId, actionEvent.id);
      toast = actionEvent;
      clearTimeout(toastTimer);
      if (actingPlayerType !== 'bot' || game.result || matchWinner) {
        toastTimer = setTimeout(() => { toast = null; }, 2600);
      } else {
        toastTimer = undefined;
      }
    }
    selected = null;
    target = null;
    privateReady = false;
    clearTurnClock();
    sfx('tap');
    if (revealForHuman) {
      clearTimeout(timer);
      clearTimeout(revealTimer);
      priestReveal = { type: revealedType, player: game.players[options.target]?.name ?? 'Ton adversaire' };
      revealTimer = setTimeout(() => {
        priestReveal = null;
        schedule();
      }, 2600);
    } else if (actingPlayerType === 'bot' && !game.result && !matchWinner) {
      startBotReading(actingPlayerIndex);
    } else {
      scheduleAfterAction();
    }
  }

  function revealPrivateHand() {
    if (!game || game.result || bot || game.phase !== 'play' || privateReady) return;
    privateReady = true;
    startTurnClock();
  }

  function play() {
    if (!selected || bot || (needsTarget && target === null)) return;
    apply(selected, { target, guess });
  }

  function runBot() {
    clearTimeout(timer);
    const scheduledTurn = game?.turn;
    const scheduledPlayer = game?.current;
    timer = setTimeout(() => {
      if (!game || game.result || matchWinner || game.phase !== 'draw'
        || game.turn !== scheduledTurn || game.current !== scheduledPlayer
        || game.players[game.current].type !== 'bot') return;
      game = drawForTurn(game);
      if (game.phase !== 'play') return;
      const action = chooseBotAction(game) ?? { cardId: game.players[game.current].hand[0]?.id };
      const card = game.players[game.current].hand.find((item) => item.id === action.cardId)
        ?? game.players[game.current].hand[0];
      if (!card) return;
      const legal = legalTargets(game, game.current, card.type === 'prince');
      const safeTarget = legal.includes(action.target) ? action.target : legal[0] ?? null;
      const safeGuess = TARGET_CARDS.includes(action.guess) ? action.guess : 'princess';
      const turnBefore = game.turn;
      apply(card, { target: safeTarget, guess: safeGuess });
      // A rejected bot action must never recursively schedule the same turn forever.
      if (game.phase === 'play' && game.turn === turnBefore && game.players[game.current].type === 'bot') {
        const fallback = game.players[game.current].hand.find((item) => item.id !== card.id);
        if (fallback) apply(fallback, { target: null, guess: null });
      }
    }, fastForwardBots ? 100 : 850);
  }

  function choose(card) {
    if (bot || game.phase !== 'play' || (forced >= 0 && current.hand[forced].id !== card.id)) return;
    if (selected?.id === card.id) {
      selected = null;
      target = null;
      resumeTurnClock();
      return;
    }
    selected = card;
    target = autoTarget(game, card.type);
    pauseTurnClock();
  }

  function name(type) { return CARD_INFO[type]?.name ?? 'Carte'; }

  function scheduleAfterAction() {
    clearTimeout(timer);
    clearTimeout(botReadingTimer);
    botReading = null;
    botReadingRunning = false;
    clearTurnClock();
    timer = setTimeout(schedule, reducedMotion ? 0 : 1400);
  }

  function closePriestReveal() {
    clearTimeout(revealTimer);
    priestReveal = null;
    scheduleAfterAction('human');
  }

  function guideCardIndex() {
    return guideCards.findIndex(([type]) => type === zoomedGuideCard);
  }

  function guideCardPosition() {
    const index = guideCardIndex();
    return index < 0 ? 0 : index + 1;
  }

  function navigateGuideCard(direction) {
    const currentIndex = guideCardIndex();
    const nextIndex = Math.max(0, Math.min(guideCards.length - 1, currentIndex + direction));
    if (nextIndex !== currentIndex && guideCards[nextIndex]) zoomedGuideCard = guideCards[nextIndex][0];
  }

  function handleGuidePointerDown(event) {
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
    guideSwipeStart = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Synthetic or already-cancelled pointer. */ }
  }

  function handleGuidePointerUp(event) {
    const start = guideSwipeStart;
    guideSwipeStart = null;
    if (!start || start.pointerId !== event.pointerId) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < 48 || Math.abs(deltaX) < Math.abs(deltaY) * 1.25) return;
    navigateGuideCard(deltaX < 0 ? 1 : -1);
  }

  function handleOverlayKeydown(event) {
    if (zoomedGuideCard && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      navigateGuideCard(event.key === 'ArrowRight' ? 1 : -1);
      event.preventDefault();
      return;
    }
    const dialog = zoomedGuideCard
      ? document.querySelector('.guide-zoom')
      : showCardGuide
        ? document.querySelector('.guide-dialog')
        : eliminationNotice
          ? document.querySelector('.elimination-dialog')
          : priestReveal
            ? document.querySelector('.priest-reveal-dialog')
            : privateReady
              ? document.querySelector('.private-turn-screen')
              : multipleHumans && game?.phase === 'play'
                ? document.querySelector('.private-handoff')
                : null;

    if (event.key === 'Escape') {
      if (zoomedPlayedCard) { zoomedPlayedCard = null; resumeBotReading(); }
      else if (zoomedGuideCard) zoomedGuideCard = null;
      else if (showCardGuide) showCardGuide = false;
      else if (priestReveal) closePriestReveal();
      else if (eliminationNotice) eliminationNotice = null;
      else return;
      event.preventDefault();
      return;
    }

    if (event.key !== 'Tab' || !dialog) return;
    const focusable = [...dialog.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')];
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
      event.preventDefault();
      first.focus();
    }
  }

  onDestroy(() => { clearTimeout(timer); clearTimeout(turnClockTimer); clearTimeout(botReadingTimer); clearTimeout(toastTimer); clearTimeout(revealTimer); });
</script>

<svelte:window onkeydown={handleOverlayKeydown} />

<section class="love" class:targeting={Boolean(selected && needsTarget)}>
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
  {:else if game.result}
    <main class="round-result-page" aria-labelledby="round-result-title">
      <header class="topbar">
        <div class="brand-mark"><span>✿</span><div><strong>Love Letter</strong><small>Le jardin des promesses</small></div></div>
        <div class="round-pill"><small>MANCHE</small><strong>{game.round}</strong></div>
        <div class="top-actions">
          <Burger ingame side="right" onmenu={onexit} onrestart={restart} onhelp={() => { zoomedGuideCard = null; showCardGuide = !showCardGuide; }} />
        </div>
      </header>
      <div class="round-result-content">
        <span class="eyebrow">{matchWinner ? 'LA COUR A RENDU SON VERDICT' : 'FIN DE LA MANCHE'}</span>
        <h1 id="round-result-title">{roundWinnerTitle}</h1>
        <p class="result-reason">{game.result.reason}</p>
        <section class="final-hands" aria-label="Une carte par joueur">
          <div class="final-hands-grid">
            {#each game.players as player, index}
              <div class="final-hand" class:final-winner={game.result.winners.includes(index)} class:out={!player.alive}>
                <div class="final-hand-player">{#if !player.alive}<strong>{eliminationTitle(player.name)}</strong>{:else}<strong>{player.name}</strong>{#if game.result.winners.includes(index)}<span>✧ Vainqueur{game.result.winners.length > 1 ? ' ex æquo' : ''}</span>{:else}<span>En lice</span>{/if}{/if}</div>
                {#if player.alive && player.hand[0]}
                  <small class="final-card-label">Carte finale</small>
                  <LoveLetterCard type={player.hand[0].type} variant="compact" />
                {:else if playerLastCards[index]}
                  <small class="final-card-label">Dernière carte jouée</small>
                  <LoveLetterCard type={playerLastCards[index].card} variant="compact" />
                {/if}
              </div>
            {/each}
          </div>
        </section>
        <p class="result-card-note">Carte la plus forte : {name(winnerCard)} · valeur {game.result.value}</p>
        <section class="scores" aria-label="Scores de la partie">{#each game.players as player}<div><span>{player.name}</span><strong>✧ {player.tokens}</strong></div>{/each}</section>
        {#if matchWinner}<div class="match-winner">✿ {matchWinnerTitle}</div>{:else}<button class="play-button result-next-round" onclick={nextRound}>Nouvelle manche <span>→</span></button>{/if}
      </div>
    </main>
  {:else}
    <header class="topbar">
      <div class="brand-mark"><span>✿</span><div><strong>Love Letter</strong><small>Le jardin des promesses</small></div></div>
      <div class="round-pill"><small>MANCHE</small><strong>{game.round}</strong></div>
      <div class="top-actions">{#if spectatingBots}<button type="button" class="spectator-fast-forward" aria-label="Accélérer jusqu’à la fin de la partie" disabled={fastForwardBots} onclick={fastForwardToEnd}>{#if fastForwardBots}Accélération…{:else}<span class="fast-forward-label">Passer à la fin</span><span class="fast-forward-short">Fin</span>{/if} <span aria-hidden="true">»</span></button>{/if}<Burger ingame side="right" onmenu={onexit} onrestart={restart} onhelp={() => { zoomedGuideCard = null; showCardGuide = !showCardGuide; }} /></div>
    </header>

    <div class="player-garden" class:four-players={game.players.length === 4}>
      {#each game.players as player, index}
        <div class="player-entry" class:active={index === game.current} class:out={!player.alive} class:target-choice={Boolean(needsTarget && targets.length > 1 && targets.includes(index))} class:target-selected={Boolean(needsTarget && targets.length > 1 && target === index)} onpointerup={(event) => { if (event.target instanceof HTMLElement && event.target.closest(".player-last-card, .next-turn-button")) return; if (needsTarget && targets.length > 1 && targets.includes(index)) target = index; }}>
        <button
          type="button"
          class="player-card"
          class:protected={player.protected}
          class:acting={lastPlayed?.actor === index}
          class:targeted={lastPlayed?.target === index}
          class:target-choice={Boolean(needsTarget && targets.length > 1 && targets.includes(index))}
          class:target-selected={Boolean(needsTarget && targets.length > 1 && target === index)}
          disabled={!needsTarget || targets.length <= 1 || !targets.includes(index)}
          aria-pressed={needsTarget && targets.length > 1 && targets.includes(index) ? target === index : undefined}
          onclick={() => { if (needsTarget && targets.length > 1 && targets.includes(index)) target = index; }}
        >
          <span class="player-turn-order" aria-label="Ordre de passage {index + 1}">{index + 1}</span>
          <div class="player-avatar" class:bot-avatar={player.type === 'bot'}>{player.type === 'bot' ? '✺' : '✿'}</div>
          <div class="player-info"><strong>{player.name}</strong><small>{!player.alive ? 'Écarté·e' : player.protected ? 'Sous protection' : index === game.current ? (player.type === 'human' ? 'À ton tour' : 'À son tour') : 'En attente'}</small></div>
          <div class="token-count"><span>✧</span>{player.tokens}</div>
          {#if player.alive}<div class="hidden-card"><span>✿</span></div>{:else}<div class="eliminated-mark">×</div>{/if}
          {#if privateReady && player.knownCard && player.knownBy === game.current && current?.type === 'human' && index !== game.current && player.alive}
            <small class="known-card">Révélée : {name(player.knownCard)}</small>
          {/if}
        </button>
        {#if !game.result && index === game.current && !bot && game.phase === 'play'}
          <div class="turn-clock player-turn-clock" class:paused={!turnClockRunning && !turnClockExpired} class:expired={turnClockExpired} role="timer" aria-label={turnClockExpired ? 'Temps écoulé, le tour reste en cours' : selected ? 'Chronomètre en pause pendant la sélection' : 'Temps de jeu : 30 secondes'}>
            <span class="turn-clock-heading"><strong>Tour en cours</strong><small>{turnClockExpired ? 'Temps écoulé · à toi de jouer' : selected ? 'En pause pendant ton choix' : '30 secondes pour jouer'}</small></span>
            <span class="turn-progress-track" aria-hidden="true"><span class="turn-progress-fill"></span></span>
          </div>
        {/if}
        {#if botReading?.playerIndex === index}
          <div class="turn-clock player-turn-clock bot-reading-clock" class:paused={!botReadingRunning} role="timer" aria-label="Lecture de la carte : 30 secondes">
            <span class="turn-clock-heading"><strong>Carte jouée</strong><small>Lecture de la carte · {Math.ceil(botReadingRemaining / 1000)} s</small></span>
            <span class="turn-progress-track" aria-hidden="true"><span class="turn-progress-fill" style:animation-play-state={botReadingRunning ? 'running' : 'paused'} style:animation-duration={fastForwardBots ? '0.9s' : '30s'}></span></span>
            <button type="button" class="next-turn-button" onclick={advanceAfterBot}>Tour suivant <span aria-hidden="true">→</span></button>
          </div>
        {/if}
        {#if playerLastCards[index]}
          <div class="player-last-card-wrap">
            <button type="button" class="player-last-card" aria-label="Voir la carte jouée par {player.name} : {CARD_INFO[playerLastCards[index].card].name}" title="Voir la carte jouée" onclick={() => { zoomedPlayedCard = { type: playerLastCards[index].card, player: player.name }; pauseBotReading(); }}>
              <LoveLetterCard type={playerLastCards[index].card} variant="gallery" />
            </button>
          </div>
        {/if}
        </div>
      {/each}
    </div>




    {#if toast}
      <div use:portal class="event-toast" class:toast-danger={toast.kind === 'elimination'} class:toast-success={toast.kind === 'victory'} role="status" aria-live="polite">
        <span aria-hidden="true">{toast.kind === 'elimination' ? '×' : toast.kind === 'victory' ? '✧' : '✿'}</span>
        <p>{toast.message}</p>
        <button type="button" class="toast-dismiss" aria-label="Fermer la notification" onclick={() => toast = null}>×</button>
      </div>
    {/if}

    {#if priestReveal}
      <div class="priest-reveal-backdrop">
        <dialog open class="priest-reveal-dialog" aria-modal="true" aria-labelledby="priest-reveal-title">
          <span class="eyebrow">RÉVÉLATION DU SAGE</span>
          <h2 id="priest-reveal-title">La carte de {priestReveal.player}</h2>
          <LoveLetterCard type={priestReveal.type} variant="reveal" />
          <p class="priest-reveal-caption">Garde ce secret en mémoire…</p>
          <button class="play-button" onclick={closePriestReveal}>Continuer <span>→</span></button>
        </dialog>
      </div>
    {/if}

    {#if eliminationNotice}
      <div class="elimination-backdrop">
        <dialog open class="elimination-dialog" role="alertdialog" aria-modal="true" aria-labelledby="elimination-title" aria-describedby="elimination-description">
          <span class="elimination-symbol">×</span>
          <span class="eyebrow">FIN DE TON AVENTURE DANS CETTE MANCHE</span>
          <h2 id="elimination-title">{eliminationTitle(eliminationNotice.player)}</h2>
          <p id="elimination-description">{eliminationNotice.message}</p>
          {#if eliminationNotice.card}
            <div class="elimination-card"><LoveLetterCard type={eliminationNotice.card} variant="compact" /></div>
          {/if}
          <p class="elimination-next">Tu peux maintenant observer la suite de la manche.</p>
          <button class="play-button" onclick={() => eliminationNotice = null}>Compris, observer la suite <span>→</span></button>
        </dialog>
      </div>
    {/if}

    {#if !game.result && !bot && game.phase === 'play' && multipleHumans && !privateReady && !eliminationNotice && !priestReveal}
      <section class="private-handoff" role="dialog" aria-modal="true" aria-labelledby="private-handoff-title">
        <span class="handoff-emblem" aria-hidden="true">✿</span>
        <span class="eyebrow">À TOI DE JOUER</span>
        <h2 id="private-handoff-title">Passe le téléphone à</h2>
        <p class="handoff-player">{current.name}</p>
        <p class="handoff-caption">Les cartes restent secrètes. Installe-toi avant de découvrir ta main.</p>
        <button class="play-button" type="button" onclick={revealPrivateHand}>Voir mes cartes <span aria-hidden="true">→</span></button>
      </section>
    {/if}

    {#if !game.result && !bot && game.phase === 'play' && privateReady}
      <section class="hand-section private-turn-screen" role="dialog" aria-modal="true" aria-labelledby="private-turn-title">
        <div class="section-heading"><div><span class="eyebrow">TOUR DE {current.name}</span><h2 id="private-turn-title">Choisis ta carte</h2><p class="private-turn-hint">Ces cartes sont visibles uniquement par toi.</p></div><span class="hand-count">2 cartes</span></div>
        <div class="hand">
          {#each current.hand as card}
            <div class="playing-card" class:selected={selected?.id === card.id} class:locked={forced >= 0 && current.hand[forced].id !== card.id}>
              <button type="button" class="playing-card-face" disabled={forced >= 0 && current.hand[forced].id !== card.id} onclick={() => choose(card)} aria-pressed={selected?.id === card.id}>
                <LoveLetterCard type={card.type} variant="hand" selected={selected?.id === card.id} locked={forced >= 0 && current.hand[forced].id !== card.id} hint={selected?.id === card.id ? 'Sélectionnée' : 'Toucher pour choisir'} />
              </button>
              {#if selected?.id === card.id}
                <div class="action-panel">
                  {#if needsTarget}
                    {#if targets.length === 1}
                      <div class="auto-target"><span>✧</span><div><small>CIBLE AUTOMATIQUE</small><strong>{game.players[target].name}</strong></div><span class="check">✓</span></div>
                    {:else}
                      <div class="target-picker">
                        <span class="target-hint">Choisis ta cible</span>
                        <div class="target-options">
                          {#each targets as targetIndex}
                            <button type="button" class:chosen={target === targetIndex} aria-pressed={target === targetIndex} onclick={() => target = targetIndex}>{game.players[targetIndex].name}</button>
                          {/each}
                        </div>
                      </div>
                    {/if}
                  {/if}
                  {#if selected.type === 'guard'}
                    <label class="guess-picker">Carte à deviner
                      <select bind:value={guess}>{#each TARGET_CARDS as type}<option value={type}>{name(type)}</option>{/each}</select>
                    </label>
                  {/if}
                  <button class="play-button" disabled={needsTarget && target === null} onclick={play}>Jouer cette carte <span>→</span></button>
                </div>
              {/if}
            </div>
          {/each}
        </div>
        {#if forced >= 0}<p class="rule-hint">La Conseillère doit être jouée avec le Régent ou la Messagère.</p>{/if}
      </section>
    {/if}

  {/if}
  {#if showCardGuide}
    <div class="guide-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) showCardGuide = false; }}>
      <dialog open id="love-letter-card-guide" class="guide-dialog" aria-modal="true" aria-labelledby="guide-title">
        <header class="guide-header"><div><span class="eyebrow">HERBIER DE LA COUR</span><h2 id="guide-title">Les cartes & leurs secrets</h2><p>Les huit personnages, leurs pouvoirs et leur place dans le paquet.</p><p class="guide-interaction-hint">Toucher une carte pour l’agrandir. Le menu ☰ permet de revenir à la partie.</p></div></header>
        <div class="guide-content">
        <div class="guide-grid">
          {#each guideCards as [type, info]}
            <button class="guide-card" onclick={() => zoomedGuideCard = type}>
              <LoveLetterCard {type} {info} variant="gallery" count={info.count} />
            </button>
          {/each}
        </div>
        <section class="guide-rules" aria-labelledby="guide-rules-title">
          <div class="guide-rules-heading">
            <span class="eyebrow">LES RÈGLES DU JARDIN</span>
            <h3 id="guide-rules-title">Comment gagner ?</h3>
          </div>
          <div class="guide-rules-grid">
            <article class="guide-rule">
              <h4>Fin d’une manche</h4>
              <ul>
                <li>Si tu es le dernier joueur encore en lice, tu remportes la manche.</li>
                <li>Si la pioche est épuisée, les joueurs encore actifs révèlent leur dernière carte. La carte de plus forte valeur l’emporte.</li>
                <li>En cas d’égalité sur la carte la plus forte, les joueurs concernés partagent la victoire et reçoivent chacun un jeton.</li>
              </ul>
            </article>
            <article class="guide-rule">
              <h4>Fin de la partie</h4>
              <p>Le premier joueur à atteindre le nombre de jetons requis remporte la partie :</p>
              <div class="token-thresholds">
                <span><strong>2 joueurs</strong><b>{tokensToWin(2)} jetons</b></span>
                <span><strong>3 joueurs</strong><b>{tokensToWin(3)} jetons</b></span>
                <span><strong>4 joueurs</strong><b>{tokensToWin(4)} jetons</b></span>
              </div>
            </article>
            <article class="guide-rule guide-rule-pile">
              <h4>La pioche</h4>
              <p>Le compteur <strong>Pioche</strong> en haut de l’écran indique les cartes encore disponibles. Au départ, elle contient :</p>
              <div class="pile-counts">
                <span>2 joueurs <strong>{initialDrawPileSize(2)} cartes</strong></span>
                <span>3 joueurs <strong>{initialDrawPileSize(3)} cartes</strong></span>
                <span>4 joueurs <strong>{initialDrawPileSize(4)} cartes</strong></span>
              </div>
              <p class="guide-rule-note">Une carte est mise de côté face cachée ; à 2 joueurs, trois cartes supplémentaires sont également retirées de la manche.</p>
            </article>
          </div>
        </section>
        </div>
        <footer class="guide-footer"><span>16 cartes · 8 personnages · 1 lettre à transmettre</span></footer>
      </dialog>
      {#if zoomedGuideCard}
        {@const zoomInfo = CARD_INFO[zoomedGuideCard]}
        <div class="guide-zoom-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) zoomedGuideCard = null; }}>
          <dialog open class="guide-zoom" aria-modal="true" aria-label="Carte {zoomInfo.name}, {guideCardPosition()} sur {guideCards.length}">
            <button class="guide-zoom-close" onclick={() => zoomedGuideCard = null} aria-label="Fermer la carte agrandie">×</button>
            <div class="guide-zoom-stage" onpointerdown={handleGuidePointerDown} onpointerup={handleGuidePointerUp} onpointercancel={() => guideSwipeStart = null}>
              <button type="button" class="guide-zoom-nav" disabled={guideCardIndex() <= 0} onclick={() => navigateGuideCard(-1)} aria-label="Carte précédente">‹</button>
              <LoveLetterCard type={zoomedGuideCard} info={zoomInfo} variant="zoom" count={zoomInfo.count} />
              <button type="button" class="guide-zoom-nav" disabled={guideCardIndex() >= guideCards.length - 1} onclick={() => navigateGuideCard(1)} aria-label="Carte suivante">›</button>
            </div>
            <span class="guide-zoom-position" aria-live="polite" aria-atomic="true">Carte {guideCardPosition()} sur {guideCards.length}</span>
            <span class="guide-zoom-hint">Balayer horizontalement, utiliser les flèches ou les boutons pour parcourir les cartes.</span>
          </dialog>
        </div>
      {/if}
    </div>
  {/if}
  {#if zoomedPlayedCard}
    <div class="guide-zoom-backdrop played-card-zoom-backdrop" role="presentation" onclick={(event) => { if (event.target === event.currentTarget) { zoomedPlayedCard = null; resumeBotReading(); } }}>
      <dialog open class="guide-zoom played-card-zoom" aria-modal="true" aria-label="Carte jouée par {zoomedPlayedCard.player}">
        <button class="guide-zoom-close" onclick={() => { zoomedPlayedCard = null; resumeBotReading(); }} aria-label="Fermer la carte agrandie">×</button>
        <LoveLetterCard type={zoomedPlayedCard.type} variant="zoom" />
        <span class="guide-zoom-hint">Toucher en dehors de la carte pour revenir à la partie</span>
      </dialog>
    </div>
  {/if}
</section>

<style>
  .love{--forest:#183f32;--leaf:#47765b;--sage:#91a985;--moss:#c8d2ae;--cream:#f5f0df;--paper:#fffdf4;--sun:#e6c77d;--ink:#243c31;--muted:#758473;--rose:#c47d78;width:min(100%,760px);max-height:100%;overflow:auto;padding:clamp(12px,3vw,24px);margin:auto;color:var(--ink);font-family:inherit;background:radial-gradient(ellipse at 50% 0%,rgba(228,202,135,.22),transparent 46%),linear-gradient(160deg,#f8f4e7,#e9efdf 72%,#dfe8d6);border:1px solid rgba(68,102,75,.12);border-radius:24px;box-shadow:0 18px 50px rgba(28,58,40,.12)}
  .setup-shell{position:relative;display:grid;grid-template-columns:1fr;gap:14px;max-width:520px;margin:auto;padding:clamp(12px,4vw,28px) 0}
  .setup-copy{text-align:center;z-index:1}.eyebrow{display:inline-flex;align-items:center;gap:7px;color:#718767;font-size:9px;font-weight:900;letter-spacing:.18em}.eyebrow i{width:7px;height:7px;border-radius:50%;background:#a7bd82;box-shadow:0 0 0 4px #a7bd8228}
  h1{margin:8px 0 5px;color:var(--forest);font-family:Georgia,serif;font-size:clamp(38px,9vw,54px);font-weight:500;letter-spacing:-.05em}.intro{max-width:340px;margin:0 auto;color:#687b68;font-family:Georgia,serif;font-size:14px;line-height:1.55}
  .hero-art{position:relative;width:min(100%,320px);margin:-4px auto -8px;padding:8px 30px 0}.hero-art :global(img){position:relative;z-index:1;filter:drop-shadow(0 10px 8px #365b3c22)}.sun-disc{position:absolute;left:50%;top:12%;width:180px;height:180px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,#efdca8 0,#e6c77d 65%,transparent 66%);opacity:.58}
  .setup-panel{display:grid;gap:16px;padding:18px;border:1px solid #d5ddc8;border-radius:20px;background:rgba(255,253,244,.82);box-shadow:0 10px 30px #24432c0d}
  .setting{display:grid;gap:8px}.setting>span,.difficulty{color:#516a54;font-size:12px;font-weight:850}.choice-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.choice-row button{display:grid;gap:2px;justify-items:center;padding:10px 4px;border:1px solid #dbe1d2;border-radius:12px;background:#f8f7ed;color:#365542;font-size:18px;font-weight:850;transition:background .15s,border-color .15s,transform .15s}.choice-row button small{color:#82917c;font-size:9px;font-weight:700}.choice-row button.chosen{border-color:#6e9873;background:#e4edda;box-shadow:inset 0 0 0 1px #6e987355;color:#214c38;transform:translateY(-1px)}
  .choice-row.humans{grid-template-columns:repeat(4,minmax(0,1fr))}.setting-note{color:#82907d;font-size:11px}.difficulty{display:grid;gap:7px}.difficulty select,.guess-picker select{width:100%;padding:11px 12px;border:1px solid #d8dfce;border-radius:11px;background:#f9f8ef;color:#355340;font:inherit;font-size:13px}
  .start-button,.play-button{display:flex;align-items:center;justify-content:center;gap:12px;width:100%;padding:14px 18px;border:0;border-radius:13px;background:linear-gradient(110deg,#315f47,#477b58);box-shadow:0 7px 16px #2c5b3b2b;color:#fff9e9;font-size:13px;font-weight:900;letter-spacing:.02em;transition:transform .15s,filter .15s}.start-button:active,.play-button:active{transform:translateY(1px)}.start-button span,.play-button span{font-size:19px}.rules-note{color:#899583;text-align:center;font-size:10px}
  .topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:2px 2px 13px;border-bottom:1px solid #cbd6c3}.brand-mark{display:flex;align-items:center;gap:9px}.brand-mark>span{display:grid;place-items:center;width:34px;height:34px;border-radius:12px;background:#dce8d2;color:#477b58;font-size:20px}.brand-mark div{display:grid;gap:1px}.brand-mark strong{color:var(--forest);font-family:Georgia,serif;font-size:17px;font-weight:600}.brand-mark small{color:#82917c;font-size:9px}.round-pill{display:grid;justify-items:center;gap:0;padding:5px 13px;border-radius:12px;background:#e6eddb}.round-pill small{color:#81917b;font-size:8px;font-weight:900;letter-spacing:.12em}.round-pill strong{color:#315d42;font-family:Georgia,serif;font-size:17px}
  
  .player-garden{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.player-card{position:relative;display:grid;width:100%;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:7px;min-height:64px;padding:9px;border:1px solid #dce2d4;border-radius:13px;background:rgba(255,253,245,.78);color:inherit;font:inherit;text-align:left;transition:border-color .15s,background .15s,opacity .15s}.player-card.active{border-color:#6d9670;background:#f6f7e9;box-shadow:inset 0 0 0 1px #6d967033}.player-card.out{opacity:.42;filter:grayscale(.8)}.player-avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:11px;background:#e3ead7;color:#557d59;font-size:18px}.player-avatar.bot-avatar{background:#eee8d2;color:#a18448}.player-info{display:grid;min-width:0;gap:2px}.player-info strong{overflow:hidden;color:#36533e;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.player-info small{color:#87927f;font-size:9px}.token-count{display:flex;align-items:center;gap:3px;color:#6b805c;font-size:12px;font-weight:900}.token-count span{color:#c49b4f;font-size:15px}.hidden-card{position:absolute;right:9px;bottom:7px;display:grid;place-items:center;width:17px;height:22px;border:1px solid #6b8865;border-radius:4px;background:repeating-linear-gradient(45deg,#4c7656,#4c7656 3px,#608965 3px,#608965 5px);color:#e5d49c;font-size:9px}.eliminated-mark{position:absolute;right:12px;bottom:8px;color:#a56f69;font-size:18px}.player-card.protected:after{position:absolute;top:-4px;right:7px;padding:2px 5px;border-radius:5px;background:#d9e8d0;color:#52734f;content:'PROTÉGÉ';font-size:7px;font-weight:900;letter-spacing:.08em}.known-card{grid-column:1/-1;color:#9a7740;font-size:9px;font-weight:800}
  
  .event-toast{position:sticky;z-index:15;top:8px;display:flex;align-items:center;gap:10px;width:fit-content;max-width:min(100%,520px);margin:0 auto 12px;padding:10px 14px;border:1px solid #cbd9c3;border-radius:13px;background:#fffdf2;box-shadow:0 10px 28px #263e2b25;color:#45634a;animation:toast-in .2s cubic-bezier(.2,.8,.2,1) both}.event-toast>span{display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:9px;background:#e6eddd;color:#66845c}.event-toast p{font-size:11px;line-height:1.4}.event-toast.toast-danger{border-color:#e2c7bd;color:#885c52}.event-toast.toast-danger>span{background:#f2e3dc;color:#a66a60}.event-toast.toast-success{border-color:#dfd1a9;color:#846b3d}.event-toast.toast-success>span{background:#f2ead4;color:#a18448}@keyframes event-in{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes toast-in{from{opacity:0;transform:translateX(-50%) translateY(-8px) scale(.98)}to{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}
  .action-spotlight{position:relative;display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:14px;margin:14px 0;padding:14px 17px;overflow:hidden;border:1px solid #b8c9ae;border-radius:19px;background:linear-gradient(120deg,#1d4938 0%,#2c6047 62%,#476f50 100%);box-shadow:0 12px 26px #1d493822;color:#f8f2dc;animation:spotlight-arrive .24s cubic-bezier(.2,.8,.2,1) both}.action-spotlight:before{position:absolute;inset:0;background:radial-gradient(circle at 90% 15%,#e6c77d33,transparent 36%);content:'';pointer-events:none}.spotlight-card{position:relative;z-index:1;display:grid;place-items:center;min-height:112px;padding:5px;border:1px solid #e6d39a66;border-radius:13px;background:linear-gradient(145deg,#fff9e8,#e6ebd9);box-shadow:0 8px 18px #102b1d55;animation:card-reveal .24s cubic-bezier(.2,.8,.2,1) both}.spotlight-card :global(img){width:100%;max-height:105px;filter:drop-shadow(0 4px 5px #1b392833)}.spotlight-value{position:absolute;z-index:2;top:5px;left:8px;color:#98783f;font-family:Georgia,serif;font-weight:900}.spotlight-copy{position:relative;z-index:1;display:grid;gap:6px;min-width:0}.spotlight-copy .eyebrow{color:#d9d7a9;font-size:8px}.spotlight-copy h2{color:#fff8e7;font-family:Georgia,serif;font-size:clamp(18px,4vw,24px);font-weight:500}.spotlight-copy p{color:#e3ead9;font-size:11px;line-height:1.5}.spotlight-target{width:fit-content;padding:4px 8px;border:1px solid #d6dca766;border-radius:7px;color:#f2dda7;font-size:9px;font-weight:800}.spotlight-spark{position:absolute;right:13px;top:9px;color:#e8d69c;font-size:18px;animation:sparkle 2s ease-in-out infinite}.spotlight-danger{border-color:#b98378;background:linear-gradient(120deg,#573b38,#805148)}.spotlight-protection{border-color:#b9c99a;background:linear-gradient(120deg,#284b3a,#55764c)}.player-card{transition:transform .15s,box-shadow .15s,border-color .15s}.player-card.acting{z-index:2;transform:translateY(-3px);box-shadow:0 0 0 2px #d4b86c,0 12px 24px #23432b25;animation:actor-pulse .25s ease-out}.player-card.targeted{border-color:#c49b58;box-shadow:0 0 0 2px #c49b5844}.event-toast{position:sticky;z-index:15;top:8px;display:flex;align-items:center;gap:10px;width:fit-content;max-width:min(100%,520px);margin:0 auto 12px;padding:10px 14px;border:1px solid #cbd9c3;border-radius:13px;background:#fffdf2;box-shadow:0 10px 28px #263e2b25;color:#45634a;animation:toast-in .2s cubic-bezier(.2,.8,.2,1) both}.event-toast>span{display:grid;place-items:center;width:25px;height:25px;flex:none;border-radius:9px;background:#e6eddd;color:#66845c}.event-toast p{font-size:11px;line-height:1.4}.event-toast.toast-danger{border-color:#e2c7bd;color:#885c52}.event-toast.toast-danger>span{background:#f2e3dc;color:#a66a60}.event-toast.toast-success{border-color:#dfd1a9;color:#846b3d}.event-toast.toast-success>span{background:#f2ead4;color:#a18448}@keyframes event-in{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}@keyframes toast-in{from{opacity:0;transform:translateY(-8px) scale(.98)}to{opacity:1;transform:translateY(0) scale(1)}}@keyframes spotlight-arrive{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}@keyframes card-reveal{from{opacity:0;transform:rotateY(70deg) scale(.85)}to{opacity:1;transform:rotateY(0) scale(1)}}@keyframes actor-pulse{50%{box-shadow:0 0 0 5px #d4b86c55,0 12px 24px #23432b25}}@keyframes sparkle{50%{transform:scale(1.25) rotate(25deg);opacity:.65}}
  .hand-section{padding:0 1px}.section-heading{display:flex;align-items:end;justify-content:space-between;margin-bottom:9px}.section-heading h2{margin:3px 0 0;color:#284a38;font-family:Georgia,serif;font-size:22px;font-weight:500}.hand-count{padding:5px 8px;border-radius:8px;background:#e3ead9;color:#72866c;font-size:9px;font-weight:850}.hand{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.playing-card{position:relative;display:grid;grid-template-rows:auto auto;align-content:start;justify-items:center;gap:4px;min-width:0;min-height:206px;padding:8px 7px 9px;overflow:hidden;border:1px solid #c9d2bc;border-radius:15px;background:linear-gradient(145deg,#fffef8 0%,#f8f5e8 52%,#e9eedf 100%);box-shadow:0 7px 16px #344c3518,inset 0 0 0 3px #fffdf5,inset 0 0 0 4px #dce3d1;color:#34513b;text-align:center;transition:transform .15s,border-color .15s,box-shadow .15s}.playing-card-face{position:relative;z-index:1;display:grid;width:100%;grid-template-rows:auto minmax(92px,auto) auto auto auto;align-content:start;justify-items:center;gap:4px;min-width:0;min-height:188px;padding:2px 2px 5px;border:0;background:transparent;color:inherit;font:inherit;text-align:center;cursor:pointer}.playing-card-face:focus-visible{outline:2px solid #4d8056;outline-offset:-3px;border-radius:10px}.playing-card:before{position:absolute;inset:7px;border:1px solid #d4ddc9;border-radius:9px;content:'';pointer-events:none}.playing-card:after{position:absolute;top:11px;right:13px;width:15px;height:15px;border:1px solid #d2b979;border-radius:50%;content:'✧';color:#b18d4e;font-size:10px;line-height:13px}.playing-card .card-art{filter:drop-shadow(0 5px 4px #314d3020)}.playing-card.selected{border-color:#719873;box-shadow:0 0 0 2px #71987355,0 9px 20px #344c3520;transform:translateY(-3px)}.playing-card.locked{opacity:.4;filter:grayscale(.65)}.card-value{position:absolute;top:11px;left:14px;z-index:1;color:#a18145;font-family:Georgia,serif;font-size:13px;font-weight:700}.card-art{width:100%;max-width:170px;align-self:center;padding:0 4px}.playing-card strong{color:#294c38;font-family:Georgia,serif;font-size:15px;font-weight:600}.card-description{max-width:180px;color:#798573;font-size:9px;line-height:1.35}.card-select{margin-top:3px;color:#9a9e85;font-size:7px;font-weight:950;letter-spacing:.12em}.playing-card.selected .card-select{color:#4d8056}
  .playing-card .action-panel{position:absolute;z-index:4;right:7px;bottom:7px;left:7px;display:grid;width:auto;gap:7px;margin:0;padding:8px 7px 6px;border:0;border-top:1px solid rgba(230,199,125,.45);border-radius:0 0 10px 10px;background:linear-gradient(180deg,rgba(9,39,31,.96),#08271ffb)}
  .playing-card.selected .ll-card.hand .power-panel{visibility:hidden}
  .playing-card.selected .ll-card.hand{padding-bottom:92px}
  .playing-card .action-panel .play-button{min-height:38px;padding:8px 7px;border-radius:8px;font-size:10px}
  .playing-card .action-panel .auto-target{gap:5px;padding:5px 6px}
  .playing-card .action-panel .auto-target strong{font-size:10px}
  .playing-card .action-panel .guess-picker{gap:4px;font-size:9px}
  .playing-card .action-panel .guess-picker select{padding:7px 6px;border-radius:7px;font-size:10px}
  .playing-card .action-panel .target-hint{margin:0;color:#7a866f;font-size:9px;line-height:1.3}
  .turn-clock{display:grid;gap:8px;margin:0;padding:8px 2px;border-bottom:1px solid rgba(226,199,127,.3);color:#e9e3c9}
  .turn-clock-heading{display:grid;gap:3px}.turn-clock-heading strong{color:#f0d58f;font-size:12px}.turn-clock-heading small{color:#b9c7aa;font-size:9px}
  .turn-progress-track{display:block;height:5px;overflow:hidden;border-radius:8px;background:#294b39}.turn-progress-fill{display:block;width:100%;height:100%;transform-origin:left;background:#e6c77d;animation:turn-countdown 30s linear forwards}
  .turn-clock.paused .turn-progress-fill{animation-play-state:paused}.turn-clock.expired .turn-progress-fill{animation:none;transform:scaleX(0)}
  @keyframes turn-countdown{from{transform:scaleX(1)}to{transform:scaleX(0)}}
  .rule-hint{margin:9px 0;padding:9px 11px;border-left:2px solid #c7a55d;background:#f1eddb;color:#8a7445;font-size:10px}.action-panel{display:grid;gap:10px;margin-top:12px;padding:12px;border:1px solid #d8e0d0;border-radius:15px;background:#f8f8ed}.auto-target{display:flex;align-items:center;gap:9px;padding:8px 10px;border-radius:10px;background:#e6eddd}.auto-target>span:first-child{color:#c49c50;font-size:20px}.auto-target div{display:grid;gap:2px}.auto-target small{color:#829078;font-size:8px;font-weight:900;letter-spacing:.12em}.auto-target strong{color:#345b41;font-size:12px}.auto-target .check{margin-left:auto;color:#5f8c5c;font-size:18px}.target-picker{display:grid;gap:7px}.target-options{display:flex;flex-wrap:wrap;gap:6px}.target-options button{padding:8px 11px;border:1px solid #d2ddca;border-radius:9px;background:#fffdf4;color:#4b6c4d;font-size:11px;font-weight:800}.target-options button.chosen{border-color:#648d67;background:#e1ecd9}.guess-picker{display:grid;gap:6px;color:#5c7459;font-size:10px;font-weight:850}.play-button:disabled{opacity:.42;box-shadow:none}
  .elimination-backdrop{position:fixed;z-index:60;inset:0;display:grid;place-items:center;padding:18px;background:#14291fba;animation:fade-in .2s ease-out}
  .elimination-dialog{display:grid;justify-items:center;gap:11px;width:min(100%,390px);padding:25px 22px;border:1px solid #d5c99f;border-radius:22px;background:linear-gradient(155deg,#fffdf4,#edf0df);box-shadow:0 24px 80px #10271d70;text-align:center;animation:spotlight-arrive .2s ease-out}
  .elimination-symbol{display:grid;place-items:center;width:48px;height:48px;border:1px solid #d8a39a;border-radius:50%;background:#f5e5dc;color:#a34f49;font-family:Georgia,serif;font-size:34px;line-height:1}
  .elimination-dialog h2{margin:0;color:#7e3e39;font-family:Georgia,serif;font-size:27px;font-weight:500}
  .elimination-dialog>p{margin:0;color:#687b68;font-size:12px;line-height:1.55}
  .elimination-card{display:flex;align-items:center;gap:9px;width:100%;max-width:210px;padding:8px 12px;border:1px solid #e0ddc8;border-radius:12px;background:#f8f5e8;color:#526b4d}
  .elimination-card :global(img){width:48px;height:58px}
  .elimination-card strong{font-family:Georgia,serif;font-size:13px}
  .elimination-dialog .elimination-next{padding-top:4px;color:#87927f;font-style:italic}
  .elimination-dialog .play-button{width:100%;margin-top:3px}
  .round-result-page{display:flex;flex:1;flex-direction:column;min-height:0;width:100%;overflow:auto;overscroll-behavior:contain;animation:fade-in .2s ease-out}
  .round-result-content{display:grid;justify-items:center;align-content:center;gap:clamp(10px,2vh,18px);width:min(100%,1040px);min-height:0;margin:auto;padding:clamp(18px,4vh,42px) 0;text-align:center}
  .round-result-content>.eyebrow{color:#e6c77d}
  .round-result-content h1{max-width:900px;margin:0;color:#f2e7c8;font-size:clamp(30px,5vw,52px);line-height:1.08}
  .round-result-content .result-reason{max-width:680px;margin:0;color:#c2cbb2;font-size:clamp(13px,1.5vw,16px);line-height:1.55}
  .round-result-content .final-hands{width:100%;margin:4px 0}
  .round-result-content .final-hands-grid{grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:clamp(10px,2vw,18px)}
  .round-result-content .final-hand{justify-items:center;gap:9px;padding:14px;border:1px solid rgba(226,199,127,.2);border-radius:14px;background:rgba(255,255,255,.035)}
  .round-result-content .final-hand.final-winner{border-color:rgba(230,199,125,.8);background:rgba(226,199,125,.09)}
  .round-result-content .final-hand-player{justify-items:center;gap:5px}
  .round-result-content .final-hand-player strong{color:#f2e7c8;font-size:clamp(13px,1.5vw,17px)}
  .round-result-content .final-hand-player span{color:#e6c77d;font-size:11px}
  .round-result-content .final-card-label{color:#b9c7aa;font-size:9px}
  .round-result-content .final-hand :global(.ll-card.compact){width:min(100%,190px);min-height:clamp(140px,25vh,220px)}
  .round-result-content .result-card-note{margin:0;color:#c2cbb2;font-size:12px}
  .round-result-content .scores{width:min(100%,620px);grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px;margin:0}
  .round-result-content .scores div{padding:10px 12px;border:1px solid rgba(226,199,125,.16);background:#234a36;color:#f1e7c9;font-size:12px}
  .round-result-content .scores strong{color:#e6c77d}
  .round-result-content .match-winner{color:#e6c77d;font-size:clamp(17px,2vw,22px)}
  .round-result-content .result-next-round{width:min(100%,360px);margin-top:4px}
  @media(max-width:600px){.round-result-content{align-content:start;padding:22px 0}.round-result-content .final-hands-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.round-result-content .final-hand{padding:9px}.round-result-content .final-hand :global(.ll-card.compact){min-height:120px}}
  @media(prefers-reduced-motion:reduce){.round-result-page{animation:none!important}}
  .scores{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;width:100%;margin:5px 0}.scores div{display:flex;justify-content:space-between;padding:8px 10px;border-radius:9px;background:#edf0e3;color:#526b4d;font-size:10px}.scores strong{color:#a18145}.match-winner{padding:9px;color:#9b7a3f;font-family:Georgia,serif;font-size:15px}
  @media(prefers-reduced-motion:reduce){.turn-progress-fill{animation:none;transform:scaleX(1)}.turn-clock.expired .turn-progress-fill{transform:scaleX(0)}}

  .guide-backdrop{position:fixed;z-index:50;inset:0;display:grid;place-items:center;padding:12px;background:#14291fba;backdrop-filter:blur(7px)}
  .guide-dialog{display:flex;flex-direction:column;width:min(100%,720px);max-height:min(92dvh,900px);overflow:hidden;border:1px solid rgba(226,199,127,.5);border-radius:22px;background:linear-gradient(155deg,#173d2e,#0b241b);box-shadow:0 24px 80px #020e0a99}
  .guide-content{min-height:0;overflow-y:auto;overscroll-behavior:contain}.guide-content .guide-grid{overflow:visible}
  .guide-header{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:19px 20px 14px;border-bottom:1px solid rgba(226,199,127,.2)}.guide-header h2{margin:4px 0;color:#f2e7c8;font-family:Georgia,serif;font-size:clamp(22px,5vw,30px);font-weight:500}.guide-header p{color:#bdc9b0;font-family:Georgia,serif;font-size:12px}.guide-close{flex:none;width:34px;height:34px;border:1px solid rgba(226,199,127,.4);border-radius:50%;background:#214a36;color:#f2dfaa;font-size:25px;line-height:1}
  .guide-interaction-hint{margin-top:7px;color:#b38a3f!important;font-size:11px;font-weight:800;letter-spacing:.02em}
  .draw-pile-count{display:flex;align-items:center;gap:7px;margin-left:auto;padding:5px 9px;border-radius:9px;background:#e6eddb;color:#315d42}.draw-pile-count small{color:#315d42;font-size:8px;font-weight:900;letter-spacing:.1em}.draw-pile-count strong{font-family:Georgia,serif;font-size:17px;font-weight:700;line-height:1}
  .guide-rules{display:grid;gap:12px;padding:4px 16px 16px;color:#e8e7ce}.guide-rules-heading h3{margin:3px 0 0;color:#f2e7c8;font:500 23px/1.2 Georgia,serif}.guide-rules-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.guide-rule{min-width:0;padding:12px 13px;background:rgba(255,255,255,.045);border-left:2px solid rgba(226,199,127,.55)}.guide-rule h4{margin:0 0 7px;color:#e6c77d;font:600 15px/1.25 Georgia,serif}.guide-rule p,.guide-rule li{color:#d2dbc8;font-size:11px;line-height:1.5}.guide-rule p{margin:0 0 7px}.guide-rule ul{display:grid;gap:6px;margin:0;padding-left:16px}.guide-rule li::marker{color:#e6c77d}.token-thresholds,.pile-counts{display:grid;gap:5px;margin-top:8px}.token-thresholds span,.pile-counts span{display:flex;justify-content:space-between;gap:8px;color:#d2dbc8;font-size:10px}.token-thresholds b,.pile-counts strong{color:#f0d48b;font-size:10px}.guide-rule-note{margin-top:8px!important;color:#aebda8!important;font-size:9px!important}.guide-rule-pile{grid-column:1/-1}
  @media(max-width:520px){.guide-rules-grid{grid-template-columns:1fr}.guide-rule-pile{grid-column:auto}.guide-rules{padding-inline:12px}.draw-pile-count{gap:5px;padding:5px 7px}}
  .guide-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;overflow:auto;padding:14px}.guide-card{position:relative;display:grid;grid-template-rows:minmax(110px,1fr) auto auto;align-content:stretch;justify-items:center;gap:7px;min-width:0;min-height:190px;padding:12px 10px 10px;border:1px solid rgba(226,199,127,.32);border-radius:15px;background:linear-gradient(155deg,rgba(35,76,54,.92),rgba(12,39,29,.96));box-shadow:inset 0 1px rgba(255,244,204,.05),0 8px 18px rgba(0,0,0,.2);color:#f1e7c9;cursor:zoom-in;text-align:center;transition:transform .15s,box-shadow .2s}.guide-card:active{transform:scale(.98)}.guide-card.guide-rare{background:linear-gradient(145deg,rgba(65,75,43,.96),rgba(22,51,36,.98));border-color:rgba(232,198,111,.65)}.guide-card :global(img){width:100%;height:100%;max-height:128px;filter:drop-shadow(0 5px 5px #314d3020)}.guide-value{position:absolute;z-index:2;top:12px;left:15px;color:#98783f;font-family:Georgia,serif;font-size:16px;font-weight:900}.guide-card-title{display:flex;align-items:center;justify-content:center;gap:8px} .guide-card-title strong{color:#f2e7c8;font-family:Georgia,serif;font-size:15px;font-weight:650} .guide-card-title small{padding:3px 6px;border-radius:6px;background:#294d37;color:#e3c77f;font-size:9px;font-weight:900} .guide-card-hint{color:#b6c4a0;font-size:8px;font-weight:800;letter-spacing:.08em;text-transform:uppercase} .guide-footer{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 16px;border-top:1px solid rgba(226,199,127,.2);color:#bdc9b0;font-size:9px}.guide-footer button{padding:9px 12px;border-radius:9px;background:#386849;color:#fff9e9;font-size:10px;font-weight:850;white-space:nowrap}
  .guide-zoom-backdrop{position:fixed;z-index:70;inset:0;display:grid;place-items:center;padding:18px;background:#10271dd9;animation:fade-in .2s ease-out}
  .guide-zoom{display:grid;justify-items:center;gap:12px;width:min(100%,430px);max-height:94dvh}
  .guide-zoom-close{justify-self:end;width:38px;height:38px;border:1px solid #d5ddc9;border-radius:50%;background:#fffdf4;color:#365b42;font-size:28px;line-height:1}
  .guide-zoom-card{position:relative;display:grid;grid-template-rows:minmax(0,1fr) auto auto auto;justify-items:center;gap:12px;width:min(100%,350px);height:min(68dvh,560px);min-height:390px;padding:clamp(22px,6vw,34px);border:2px solid #d4c58e;border-radius:24px;background:linear-gradient(155deg,#fffef8,#f7f2df 58%,#e7eddd);box-shadow:inset 0 0 0 5px #fffdf5,inset 0 0 0 7px #dce3d1,0 24px 70px #081b13a6;color:#34513b;text-align:center}
  .guide-zoom-card.guide-rare{background:linear-gradient(155deg,#fffef8,#f4e8c9 58%,#e9ead8);border-color:#c8a95e}
  .guide-zoom-card :global(img){width:100%;height:100%;max-height:330px;filter:drop-shadow(0 10px 9px #314d3030)}
  .guide-zoom-value{position:absolute;top:19px;left:23px;color:#98783f;font-family:Georgia,serif;font-size:24px;font-weight:900}
  .guide-zoom-card h3{color:#294c38;font-family:Georgia,serif;font-size:clamp(24px,6vw,30px);font-weight:600}
  .guide-zoom-card p{max-width:280px;color:#687b68;font-size:13px;line-height:1.55}
  .guide-zoom-count{padding:6px 10px;border-radius:8px;background:#e8eddd;color:#7a875f;font-size:10px;font-weight:900}
  .guide-zoom-hint{color:#f3f0df;font-size:10px;text-align:center}
  @media(max-width:440px){.action-spotlight{grid-template-columns:82px minmax(0,1fr);gap:10px;padding:11px}.spotlight-card{min-height:94px}.spotlight-copy p{font-size:10px}.guide-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.guide-card{min-height:166px;padding:10px 7px}.guide-card :global(img){max-height:105px}.guide-footer{align-items:flex-start;flex-direction:column}.guide-footer button{width:100%}.guide-button{padding:8px}.guide-button span{font-size:13px}}
  @media(prefers-reduced-motion:reduce){.guide-dialog *{animation:none!important;transition:none!important}}
  
  @media(min-width:560px){.setup-shell{grid-template-columns:1fr 1fr;align-items:center;max-width:650px;gap:8px 20px}.setup-copy{grid-column:1/-1}.hero-art{grid-column:1;grid-row:2;width:100%;margin:0}.setup-panel{grid-column:2;grid-row:2}.player-garden{grid-template-columns:repeat(4,minmax(0,1fr))}.player-garden:not(.four-players){grid-template-columns:repeat(3,minmax(0,1fr))}.playing-card{min-height:226px}.card-art{max-width:185px}}
  @media(max-width:360px){.love{padding:10px}.playing-card{min-height:190px;padding:8px 6px}.card-description{font-size:8px}.player-card{grid-template-columns:29px minmax(0,1fr) auto;padding:7px}.player-avatar{width:28px;height:28px}}
  .player-entry{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:0;min-width:0;overflow:hidden;border:1px solid rgba(218,194,133,.22);border-radius:13px;background:linear-gradient(145deg,rgba(26,65,46,.9),rgba(13,42,31,.92));transition:border-color .15s,background .15s,opacity .15s}
  .player-entry.active{border-color:rgba(218,194,133,.22);background:linear-gradient(145deg,rgba(26,65,46,.9),rgba(13,42,31,.92));box-shadow:none}
  .player-entry.out{opacity:.42;filter:grayscale(.8)}
  .player-turn-order{position:absolute;top:5px;left:5px;z-index:2;display:grid;width:17px;height:17px;place-items:center;border:1px solid rgba(230,199,125,.45);border-radius:50%;background:#102d22;color:#e6c77d;font-size:8px;font-weight:900;line-height:1}
  .player-entry.active .player-turn-order{background:#e6c77d;color:#183b2b}
  .player-entry .player-card{padding-left:28px;border:0!important;box-shadow:none!important;background:transparent!important}
  .player-entry.active .player-card{border:0!important;box-shadow:none!important;background:transparent!important}
  .player-entry .player-card.target-choice{background:rgba(15,48,35,.96)!important}
  .player-entry .player-card.target-selected{background:linear-gradient(145deg,#345b42,#1a3e2e)!important}
  .player-turn-clock{margin:0 7px 7px;padding:7px 2px 6px;border-bottom:0}
  .player-turn-clock .turn-clock-heading{display:flex;align-items:center;justify-content:space-between;gap:5px}
  .player-turn-clock .turn-clock-heading strong{font-size:9px}
  .player-turn-clock .turn-clock-heading small{font-size:8px;text-align:right}
  .player-turn-clock .turn-progress-track{height:4px}
  .next-turn-button{display:flex;align-items:center;justify-content:center;gap:7px;min-height:34px;padding:7px 10px;border:0;border-bottom:1px solid rgba(230,199,125,.65);border-radius:0;background:rgba(230,199,125,.12);color:#f3dfaa;font-size:10px;font-weight:850}
  .next-turn-button span{font-size:14px}
  .player-last-card-wrap{display:grid;justify-items:center;min-width:0;padding:0 7px 8px;background:transparent}
  .player-last-card{display:block;width:min(100%,170px);min-width:0;padding:0;border:0;border-radius:9px;background:transparent;cursor:zoom-in;transition:transform .15s}
  .player-last-card:active{transform:scale(.97)}
  .player-last-card:focus-visible{outline:3px solid #e6c77d;outline-offset:3px}
  .player-last-card :global(.ll-card.gallery){width:100%;max-height:none;aspect-ratio:.72}
  .player-last-card :global(.ll-card.gallery .power-panel){min-height:70px}
  .player-last-card :global(.ll-card.gallery .power-panel p){font-size:clamp(9px,1.3vw,11px);line-height:1.3}
  .player-last-card :global(.ll-card.gallery .name-ribbon){font-size:clamp(9px,1.2vw,12px)}
  .played-card-owner{color:#f2e7c8;font:500 14px Georgia,serif;text-align:center}
  @media(prefers-reduced-motion:reduce){.love *{animation:none!important;transition:none!important}}

  /* The hand should read as a distinct set of physical cards, not more app panels. */
  .playing-card{border:1px solid #6f896d;background:linear-gradient(155deg,#315c45 0%,#244b39 58%,#193d30 100%);box-shadow:0 9px 18px #183d2d35,inset 0 0 0 3px #416b50,inset 0 0 0 4px #a88d55;color:#f8f0d9}
  .playing-card:before{border-color:#78906c}
  .playing-card:after{border-color:#d4bd7e;color:#e3c77e}
  .playing-card .card-value{color:#f0d48b}
  .playing-card strong{color:#fff4d8}
  .playing-card .card-description{color:#d1dec7}
  .playing-card .card-select{color:#b6c8a9}
  .playing-card.selected{border-color:#e3c77e;background:linear-gradient(155deg,#416e4e,#28533c 58%,#1d4434);box-shadow:0 0 0 2px #e3c77e88,0 12px 24px #183d2d45,inset 0 0 0 3px #527b58,inset 0 0 0 4px #e3c77e;transform:translateY(-4px)}
  .playing-card.selected .card-select{color:#f0d48b}
  .playing-card.locked{opacity:.42}
  
  
  
  
  
  
  


  .player-card.target-choice{cursor:pointer;border-color:#b99a58;box-shadow:0 0 0 1px #b99a5844,0 5px 14px #344c3518;transition:transform .18s,border-color .18s,box-shadow .18s}
  .player-card.target-choice:focus-visible{outline:3px solid #bd9b55;outline-offset:3px}
  .player-card.target-choice:after{content:'CHOISIR';grid-column:1/-1;justify-self:end;padding:3px 6px;border-radius:5px;background:#e8e0c8;color:#80683b;font-size:8px;font-weight:900;letter-spacing:.08em}
  .player-card.target-selected{border-color:#b58d42;background:linear-gradient(145deg,#fff8df,#f1e5c4);box-shadow:0 0 0 2px #c29d4f77,0 8px 18px #344c3520;transform:translateY(-2px)}
  .player-card.target-selected:after{content:'CIBLE SÉLECTIONNÉE';background:#e5d4a7;color:#70572d}
  .target-hint{margin:0;color:#7a896f;font-size:10px}


  .priest-reveal-backdrop{position:fixed;z-index:65;inset:0;display:grid;place-items:center;padding:18px;background:#10271dcc;animation:fade-in .2s ease-out}
  .priest-reveal-dialog{display:grid;justify-items:center;gap:12px;width:min(100%,360px);padding:22px;border:1px solid #d4c58e;border-radius:23px;background:linear-gradient(155deg,#fffdf4,#e9efdf);box-shadow:0 25px 80px #081b1377;text-align:center;animation:priest-dialog-in .2s cubic-bezier(.2,.8,.2,1) both}
  .priest-reveal-dialog h2{color:#294c38;font-family:Georgia,serif;font-size:clamp(22px,6vw,29px);font-weight:500}
  .priest-reveal-card{position:relative;display:grid;justify-items:center;gap:9px;width:min(100%,240px);min-height:290px;padding:20px 17px;border:2px solid #c8ae69;border-radius:19px;background:linear-gradient(155deg,#fffef8,#f5f0dc 58%,#e7eddd);box-shadow:inset 0 0 0 4px #fffdf5,inset 0 0 0 6px #dce3d1,0 16px 35px #203b2c35;animation:priest-card-flip .25s cubic-bezier(.18,.75,.25,1) both;transform-style:preserve-3d}
  .priest-reveal-value{position:absolute;top:15px;left:18px;color:#98783f;font-family:Georgia,serif;font-size:20px;font-weight:900}
  .priest-reveal-art{display:grid;place-items:center;width:100%;height:155px;margin-top:8px}
  .priest-reveal-art :global(img){width:100%;height:100%;filter:drop-shadow(0 7px 7px #314d3030)}
  .priest-reveal-card strong{color:#294c38;font-family:Georgia,serif;font-size:22px}
  .priest-reveal-card p{max-width:190px;color:#74836f;font-size:10px;line-height:1.45}
  .priest-reveal-caption{color:#87927f;font-family:Georgia,serif;font-size:12px;font-style:italic}
  .priest-reveal-dialog>.play-button{width:100%}
  @keyframes priest-card-flip{0%{opacity:0;transform:perspective(900px) rotateY(90deg) scale(.8)}55%{opacity:1;transform:perspective(900px) rotateY(-8deg) scale(1.03)}100%{opacity:1;transform:perspective(900px) rotateY(0) scale(1)}}
  @keyframes priest-dialog-in{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
  @media(prefers-reduced-motion:reduce){.priest-reveal-card,.priest-reveal-dialog{animation:none!important}}


  /* Card typography and corner indices: readable at hand size, consistent in the guide. */
  .playing-card{grid-template-rows:minmax(104px,1fr) auto auto auto;gap:6px;padding:24px 10px 10px}
  .playing-card:after{content:none}
  .playing-card .card-art{width:100%;max-width:190px;min-height:100px;padding:0}
  .playing-card .card-art :global(img){width:100%;height:auto;max-height:126px}
  .playing-card .card-name{font-size:clamp(17px,2.4vw,21px);line-height:1.05;letter-spacing:.015em;text-transform:uppercase}
  .playing-card .card-description{max-width:190px;font-size:clamp(10px,1.35vw,12px);line-height:1.4}
  .card-corner{position:absolute;z-index:2;top:8px;color:#f0d48b;font-family:Georgia,serif;font-size:20px;font-weight:800;line-height:1}
  .card-corner-left{left:13px}
  .card-corner-right{right:13px}
  .guide-card{grid-template-rows:minmax(104px,1fr) auto auto auto;gap:6px;padding:26px 11px 11px}
  .guide-card :global(img){max-height:124px}
  .guide-value{top:9px;color:#98783f;font-size:18px}
  .guide-corner-left{left:13px}
  .guide-corner-right{right:13px}
  .guide-card-description{max-width:230px;color:#687b68;font-size:10px;line-height:1.35}
  .guide-card-hint{margin-top:2px}
  .guide-zoom-card{grid-template-rows:minmax(0,1fr) auto auto auto;gap:10px;padding-top:clamp(38px,8vw,52px)}
  .guide-zoom-value{top:15px;color:#98783f;font-size:27px}
  .guide-zoom-left{left:20px}
  .guide-zoom-right{right:20px;left:auto}
  .guide-zoom-card h3{font-size:clamp(27px,6vw,34px);letter-spacing:.02em;text-transform:uppercase}
  .guide-zoom-card p{font-size:15px;line-height:1.5}
  .priest-reveal-value{top:12px;font-size:23px}
  .priest-reveal-left{left:15px}
  .priest-reveal-right{right:15px;left:auto}
  @media(max-width:440px){
    .playing-card{grid-template-rows:minmax(90px,1fr) auto auto auto;min-height:220px;padding:23px 7px 9px}
    .playing-card .card-art :global(img){max-height:108px}
    .playing-card .card-name{font-size:16px}
    .playing-card .card-description{font-size:9px}
    .guide-card{grid-template-rows:minmax(88px,1fr) auto auto auto;min-height:190px}
    .guide-card :global(img){max-height:105px}
    .guide-card-description{font-size:9px}
  }


  /* One shared card renderer owns the visual language in every context. */
  .playing-card {
    display: block;
    min-height: 0;
    padding: 0;
    overflow: visible;
    border: 0;
    border-radius: 17px;
    background: transparent;
    box-shadow: none;
    color: inherit;
    text-align: initial;
    transform: none;
  }
  .playing-card::before,.playing-card::after { content: none; }
  .playing-card :global(.ll-card) { width: 100%; }
  .playing-card.selected { border: 0; background: transparent; box-shadow: none; transform: none; }
  .playing-card:focus-visible { outline: 3px solid #f1d27b; outline-offset: 4px; }
  .playing-card.locked { opacity: 1; filter: none; }
  .guide-card {
    display: block;
    min-height: 0;
    padding: 0;
    overflow: visible;
    border: 0;
    border-radius: 13px;
    background: transparent;
    box-shadow: none;
    color: inherit;
    cursor: zoom-in;
  }
  .guide-card::before,.guide-card::after { content: none; }
  .guide-card:active { transform: scale(.985); }
  .guide-card:focus-visible { outline: 3px solid #c9a95d; outline-offset: 3px; }
  .guide-card :global(.ll-card) { width: 100%; }
  .guide-zoom { width: min(100%, 390px); }
  .guide-zoom :global(.ll-card.zoom) { max-height: min(72dvh, 620px); }
  .spotlight-card { display: block; min-height: 0; padding: 0; border: 0; background: transparent; box-shadow: none; }
  .spotlight-card :global(.ll-card) { max-height: 150px; }
  .elimination-card { display: block; width: min(100%, 250px); max-width: 250px; padding: 0; border: 0; background: transparent; }
  .elimination-card :global(.ll-card.compact) { min-height: 60px; }
  .priest-reveal-dialog :global(.ll-card.reveal) { margin: 4px 0; }
  @media (min-width: 620px) { .guide-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
  @media (max-width: 440px) {
    .playing-card { min-height: 0; padding: 0; }
    .playing-card :global(.ll-card.hand) { aspect-ratio: .68; }
    .guide-card { min-height: 0; padding: 0; }
  }


  /* Twilight greenhouse atmosphere, inspired by Hokito's immersive game shell. */
  .love {
    position: relative;
    isolation: isolate;
    --forest: #e7e2ca;
    --leaf: #a4b98b;
    --sage: #b6c4a0;
    --moss: #d3d9b8;
    --cream: #f5f0df;
    --paper: #fff8e6;
    --sun: #e7c779;
    --ink: #e8e2ce;
    --muted: #a6b29a;
    --rose: #d69a82;
    background:
      radial-gradient(ellipse at 50% -12%, rgba(201,166,91,.25), transparent 44%),
      radial-gradient(ellipse at 4% 42%, rgba(48,103,67,.28), transparent 38%),
      radial-gradient(ellipse at 100% 78%, rgba(37,87,58,.28), transparent 40%),
      linear-gradient(155deg,#102d23 0%,#0b241d 52%,#081c17 100%);
    border: 1px solid rgba(218,190,119,.3);
    box-shadow: 0 24px 70px rgba(2,14,10,.42), inset 0 0 0 1px rgba(246,222,159,.06);
  }
  .love::before {
    position: absolute;
    z-index: -1;
    inset: 0;
    border-radius: inherit;
    pointer-events: none;
    content: '';
    opacity: .7;
    background:
      radial-gradient(ellipse at 0% 0%, transparent 0 20%, rgba(133,163,105,.08) 20.2% 20.7%, transparent 21% 28%, rgba(133,163,105,.06) 28.2% 28.7%, transparent 29%),
      radial-gradient(ellipse at 100% 100%, transparent 0 20%, rgba(133,163,105,.08) 20.2% 20.7%, transparent 21% 28%, rgba(133,163,105,.06) 28.2% 28.7%, transparent 29%),
      radial-gradient(circle at 50% 30%, rgba(236,202,125,.09), transparent 42%);
  }
  .love::after {
    position: absolute;
    z-index: -1;
    inset: 7px;
    border: 1px solid rgba(224,195,123,.12);
    border-radius: 18px;
    pointer-events: none;
    content: '';
  }
  .love .eyebrow { color: #d5bd80; }
  .love h1 { color: #f3e8c8; text-shadow: 0 4px 24px rgba(223,190,113,.12); }
  .love .intro { color: #c1c8ad; }
  .love .setup-panel {
    border-color: rgba(215,190,126,.32);
    background: linear-gradient(145deg,rgba(24,62,45,.94),rgba(12,39,29,.94));
    box-shadow: 0 18px 38px rgba(0,0,0,.2),inset 0 1px rgba(255,244,204,.05);
  }
  .love .setting>span,.love .difficulty { color: #e2d3a6; }
  .love .choice-row button {
    border-color: rgba(211,194,145,.24);
    background: rgba(8,31,23,.72);
    color: #f1e7c9;
  }
  .love .choice-row button small { color: #aeb99e; }
  .love .choice-row button.chosen {
    border-color: #d5b66d;
    background: linear-gradient(145deg,#d9c17d,#b6954f);
    box-shadow: inset 0 0 0 1px rgba(255,245,204,.3),0 5px 16px rgba(0,0,0,.18);
    color: #173b2b;
  }
  .love .choice-row button.chosen small { color: #38533b; }
  .love .setting-note,.love .rules-note { color: #b1bda3; }
  .love .difficulty select,.love .guess-picker select {
    border-color: rgba(211,194,145,.28);
    background: #102f23;
    color: #f2e8cc;
  }
  .love .start-button,.love .play-button {
    border: 1px solid #e3c77f;
    background: linear-gradient(110deg,#b18a48,#d5b76d 52%,#a78345);
    box-shadow: 0 7px 18px rgba(0,0,0,.25),inset 0 1px rgba(255,247,213,.42);
    color: #173525;
  }
  .love .topbar { border-color: rgba(222,196,129,.25); }
  .love .brand-mark>span { background: #234b36; color: #e4c87f; }
  .love .brand-mark strong { color: #f2e7c8; }
  .love .brand-mark small,.love .round-pill small { color: #aab79c; }
  .love .round-pill { border: 1px solid rgba(221,194,124,.25); background: #173d2d; }
  .love .round-pill strong { color: #ecd99e; }
  .love .player-card { border:0; border-radius:0; background:transparent; box-shadow:none; }
  .love .player-card.active { border:0; background:transparent; box-shadow:none; }
  .love .player-info strong { color: #f0e5c7; }
  .love .player-info small,.love .known-card { color: #bdc4a8; }
  .love .player-avatar { background: #315a3e; color: #e3c87e; }
  .love .player-avatar.bot-avatar { background: #54482d; color: #ead29a; }
  .love .event-toast { border-color: rgba(221,194,129,.28); background: #183e2d; color: #f1e6c8; }
  .love .event-toast p { color: #f1e6c8; }
  .love .section-heading h2,.love .hand-section h2 { color: #f1e7cb; }
  .love .section-heading .eyebrow { color: #d5bd80; }
  .love .hand-count { background: #234a36; color: #f1e7cb; }
  .love .action-panel { border-color: rgba(221,194,129,.28); background: rgba(19,54,38,.95); }
  .love .target-hint,.love .guess-picker { color: #e3d8b6; }
  .love .rule-hint { color: #315d42; }
  .love .top-actions { align-items: center; }
  .love .top-actions :global(.burger) { flex: none; }
  @media (prefers-reduced-motion: no-preference) {
    .love::before { animation: garden-glow 12s ease-in-out infinite alternate; }
    @keyframes garden-glow { from { opacity: .48; } to { opacity: .82; } }
  }
  @media (prefers-reduced-motion: reduce) { .love::before { animation: none; } }


  :global(body.love-letter-active){margin:0!important;padding:0!important;overflow:hidden!important;background:#0b211a!important;color:#eee8d5}
  :global(body.love-letter-active #app){width:100%;min-height:100dvh;margin:0;padding:0;background:#0b211a}
  .love .top-actions{display:flex;align-items:center;gap:8px;flex:none;margin-right:0}
  .love .spectator-fast-forward{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:40px;padding:8px 11px;border:1px solid rgba(230,199,125,.65);border-radius:8px;background:rgba(230,199,125,.14);color:#f8e9bd;font-size:12px;font-weight:850;white-space:nowrap;cursor:pointer}
  .love .spectator-fast-forward:hover{background:rgba(230,199,125,.24)}
  .love .spectator-fast-forward:disabled{opacity:.72;cursor:progress}
  .love .spectator-fast-forward:focus-visible{outline:2px solid #f1d27b;outline-offset:3px}
  .love .spectator-fast-forward > span:last-child{font-size:17px;color:#f0d58f}
  .love .spectator-fast-forward .fast-forward-short{display:none}
  .love .spectator-fast-forward:disabled span{display:none}
  .love .guide-button{
    display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:8px 10px;
    border:0;border-bottom:1px solid rgba(227,199,127,.65);border-radius:0;background:transparent;box-shadow:none;
    color:#fff8e8;font-size:14px;font-weight:800;line-height:1.2;white-space:nowrap
  }
  .love .guide-button span{color:#f0d58f;font-size:18px}
  .love .guide-button:focus-visible{outline:2px solid #e3c77f;outline-offset:3px}
  @media(max-width:440px){
    .love .topbar{gap:7px;padding-bottom:8px}
    .love .brand-mark{gap:6px;min-width:0}
    .love .brand-mark>span{width:30px;height:30px;flex:none}
    .love .brand-mark strong{font-size:15px}
    .love .brand-mark small{font-size:8px}
    .love .round-pill{padding:4px 8px;flex:none}
    .love .spectator-fast-forward{min-height:38px;padding:6px 7px;font-size:10px}
    .love .spectator-fast-forward > span:last-child{font-size:14px}
    .love .spectator-fast-forward .fast-forward-label{display:none}
    .love .spectator-fast-forward .fast-forward-short{display:inline}
    .love .guide-button{gap:5px;min-height:44px;padding:7px 6px;font-size:12px}
    .love .guide-button span{font-size:14px}
  }
  .love{box-sizing:border-box;width:100%;max-width:none;height:100dvh;max-height:none;min-height:100dvh;margin:0;padding:max(12px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));overflow:auto;display:flex;flex-direction:column;border:0;border-radius:0;box-shadow:none;background:radial-gradient(ellipse at 50% 0%,rgba(196,160,91,.13),transparent 42%),radial-gradient(ellipse at 12% 72%,rgba(45,99,64,.16),transparent 36%),linear-gradient(160deg,#102b21 0%,#0b211a 58%,#081a15 100%);color:#eee8d5}
  .love::before,.love::after{content:none;display:none}
  .setup-shell{width:min(100%,560px);max-width:560px;flex:1;align-content:center;justify-content:center;gap:clamp(8px,2vh,18px);padding:10px 0}
  .setup-copy{text-align:left}.setup-copy .intro{margin-left:0}
  .hero-art{width:min(100%,210px);margin:-4px auto -12px}.sun-disc{width:130px;height:130px}
  .setup-panel{gap:14px;padding:4px 0 0;border:0;border-radius:0;background:transparent;box-shadow:none;backdrop-filter:none}
  .choice-row{gap:10px}.choice-row button{border:0;border-bottom:1px solid rgba(226,211,167,.22);border-radius:0;background:rgba(255,255,255,.035);box-shadow:none}
  .choice-row button.chosen{border-bottom:2px solid #d5b66d;border-radius:0;box-shadow:none;transform:none}
  .difficulty select,.guess-picker select{border:0;border-bottom:1px solid rgba(226,211,167,.35);border-radius:0;background:transparent}
  .start-button,.play-button{border:0;border-radius:0;box-shadow:none}
  .topbar{width:100%;flex:none;border:0;padding:0 0 10px}.top-actions{gap:12px}
  .player-garden{gap:0 18px}.player-card{border:0;border-bottom:1px solid rgba(224,205,151,.17);border-radius:0;background:transparent;box-shadow:none;padding:8px 2px}
  .player-card.active{border-color:#d5b66d;border-radius:0;background:rgba(220,192,119,.07)}
  .action-panel{border:0;border-radius:0;box-shadow:none;background:rgba(255,255,255,.045)}
.action-panel{padding:12px 0}
  .event-toast{border-radius:0;box-shadow:none}
  .guide-dialog,.round-result,.priest-reveal-dialog,.elimination-dialog{border-radius:0;box-shadow:none}
  .playing-card,.guide-card,.spotlight-card,.elimination-card{border:0;border-radius:0;box-shadow:none}
  @media(min-width:760px){.love{padding-left:clamp(24px,5vw,72px);padding-right:clamp(24px,5vw,72px)}.setup-shell{width:min(100%,680px);max-width:680px}.hero-art{width:min(100%,230px)}}
  @media(max-height:740px){.setup-shell{gap:6px}.hero-art{width:min(100%,145px);margin:-8px auto -14px}.sun-disc{width:100px;height:100px}.setup-panel{gap:9px}.setup-copy h1{font-size:clamp(32px,7vh,46px)}}
  /* Keep the card-guide control clear of the fixed burger on narrow screens. */
  @media(max-width:440px){
    .love .topbar{display:flex;gap:8px;align-items:center}
    .love .brand-mark{flex:1 1 auto;min-width:0}
    .love .round-pill{flex:none}
    /* Burger is portaled to body and fixed to the viewport: reserve its hit area. */
    .love .top-actions{flex:0 0 auto;gap:6px;margin-left:auto;margin-right:56px}
    .love .guide-button{display:grid;place-items:center;flex:0 0 44px;width:44px;min-width:44px;height:44px;padding:0}
    .love .guide-button-label{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
  }
  .love .guide-button:focus-visible{outline:2px solid #f1d27b;outline-offset:3px}
  .love dialog[open]{position:relative;inset:auto;margin:0;color:inherit}.love dialog.guide-zoom[open]{border:0;padding:0;background:transparent}
  /* Every modal uses the same deep greenhouse palette; avoid browser-white dialog surfaces. */
  .love .priest-reveal-dialog,
  .love .elimination-dialog {
    border:1px solid rgba(226,199,127,.48);
    background:linear-gradient(155deg,#173d2e,#0b241b);
    color:#f1e7c9;
    box-shadow:0 24px 80px #020e0acc;
  }
  .love .priest-reveal-dialog h2 { color:#f2e7c8; }
  .love .priest-reveal-caption { color:#c2cbb2; }
  .love .elimination-dialog h2 { color:#f0c2a9; }
  .love .elimination-dialog>p { color:#d5ddc8; }
  .love .elimination-symbol { border-color:#a96d61; background:#573b38; color:#f0c2a9; }
  .love .elimination-card { border-color:rgba(226,199,127,.28); background:#102f23; color:#f1e7c9; }
  .love .elimination-dialog .elimination-next { color:#b9c7aa; }
  .love .scores div { background:#234a36; color:#f1e7c9; }
  .love .scores strong,.love .match-winner { color:#e6c77d; }
  
  .love .guide-zoom-close { border:1px solid rgba(226,199,127,.45); background:#214a36; color:#f2dfaa; }

  .love button:focus-visible,.love select:focus-visible{outline:2px solid #f1d27b;outline-offset:3px}

  /* The herbarium is one page: the backdrop owns the vertical scroll. */
  .love .guide-backdrop {
    display: block;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: max(12px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  }
  .love .guide-dialog {
    width: min(100%, 900px);
    max-height: none;
    height: auto;
    min-height: calc(100dvh - 24px);
    margin: 0 auto;
    overflow: visible;
    border-radius: 18px;
  }
  .love .guide-content { min-height: 0; overflow: visible; overscroll-behavior: auto; }
  .love .guide-header { align-items: center; }
  .love .guide-zoom { width: min(100%, 560px); max-height: 96dvh; }
  .love .guide-zoom-stage {
    display: grid;
    grid-template-columns: 42px minmax(0,1fr) 42px;
    align-items: center;
    gap: clamp(6px, 2vw, 14px);
    width: min(100%, 500px);
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .love .guide-zoom-nav {
    display: grid;
    place-items: center;
    width: 42px;
    height: 48px;
    padding: 0;
    border: 1px solid rgba(226,199,127,.55);
    border-radius: 12px;
    background: #214a36;
    color: #f2dfaa;
    font-size: 30px;
    line-height: 1;
  }
  .love .guide-zoom-nav:disabled { opacity: .35; cursor: not-allowed; }
  .love .guide-zoom-position { color: #e6c77d; font-size: 12px; font-weight: 850; letter-spacing: .06em; }
  .love .guide-zoom-hint { max-width: 34ch; }
  .love .brand-mark > span,
  .love .player-avatar,
  .love .hidden-card,
  .love .elimination-symbol,
  .love .guide-zoom-close {
    display: grid;
    place-items: center;
    line-height: 1;
    text-align: center;
  }
  @media(max-width:440px) {
    .love .guide-zoom-stage { grid-template-columns: 36px minmax(0,1fr) 36px; gap: 5px; }
    .love .guide-zoom-nav { width: 36px; height: 44px; }
    .love .guide-zoom-card { min-height: min(390px, 58dvh); height: min(62dvh, 500px); padding: 18px; }
  }

 

  /* Setup and card-list actions stay integrated into the greenhouse, not on white panels. */
  .love .setup-panel {
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    backdrop-filter: none;
    padding-inline: 0;
  }
  .love .guide-link {
    justify-self: center;
    width: fit-content;
    max-width: 100%;
    padding: 8px 4px;
    border: 0;
    border-bottom: 1px solid rgba(227,199,127,.55);
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    color: #f0d58f;
    font-size: 11px;
    font-weight: 800;
    line-height: 1.4;
    text-align: center;
  }
  .love .guide-link:hover,
  .love .guide-link:active {
    background: transparent;
    box-shadow: none;
    filter: brightness(1.12);
  }
  .love .guide-link:focus-visible {
    outline: 2px solid #e3c77f;
    outline-offset: 3px;
  }

  /* Player cards become compact, explicit target actions instead of stacked badges. */
  .love .player-card.target-choice {
    background: rgba(15,48,35,.96);
    color: #f1e7c9;
  }
  .love .player-card.target-choice .player-info strong { color: #fff3d4; }
  .love .player-card.target-choice .player-info small { color: #c2c9ad; }
  .love .player-card.target-choice .token-count { color: #f1e7c9; }
  .love .player-card.target-choice .hidden-card { display: none; }
  .love .player-card.target-choice:after {
    position: absolute;
    right: 7px;
    bottom: 6px;
    z-index: 3;
    grid-column: auto;
    padding: 3px 6px;
    border: 1px solid rgba(230,199,125,.55);
    border-radius: 4px;
    background: #102d22;
    color: #f0d58f;
    font-size: 8px;
    line-height: 1.1;
    pointer-events: none;
  }
  .love .player-card.target-selected {
    background: linear-gradient(145deg,#345b42,#1a3e2e);
    color: #fff4d8;
    transform: none;
  }
  .love .player-card.target-selected:after {
    content: '✓ CIBLE';
    border-color: #e6c77d;
    background: #e6c77d;
    color: #183b2b;
  }

  @media (max-width: 600px) {
    .love.targeting .player-garden {
      grid-template-columns: repeat(2,minmax(0,1fr));
      gap: 5px;
    }
    .love.targeting .player-card {
      min-height: 52px;
      grid-template-columns: 27px minmax(0,1fr) auto;
      gap: 5px;
      padding: 6px 7px;
    }
    .love.targeting .player-avatar { width: 26px; height: 26px; }
    .love.targeting .player-info strong { font-size: 10px; }
    .love.targeting .player-info small { font-size: 8px; }
    .love.targeting .token-count { font-size: 10px; }
    .love.targeting .hidden-card {
      top: 5px;
      right: 6px;
      bottom: auto;
      width: 13px;
      height: 17px;
    }
    .love.targeting .hand-section { margin-top: 5px; }
    .love.targeting .section-heading { margin-bottom: 5px; }
    .love.targeting .section-heading h2 { font-size: 17px; }
    .love.targeting .hand { gap: 6px; }
    .love.targeting .playing-card :global(.ll-card.hand) {
      height: clamp(185px,28dvh,220px);
      aspect-ratio: auto;
      grid-template-rows: minmax(0,1fr) auto auto;
      padding: 5px;
    }
    .love.targeting .playing-card :global(.ll-card.hand .name-ribbon) {
      min-height: 22px;
      margin-inline: -2px;
      padding: 3px 4px;
      font-size: 9px;
    }
    .love.targeting .playing-card.selected :global(.ll-card.hand .power-panel) { visibility:hidden; }
    .love.targeting .playing-card.selected :global(.ll-card.hand) { padding-bottom: 82px; }
    .love.targeting .playing-card :global(.ll-card.hand .power-panel) {
      min-height: 42px;
      gap: 2px;
      padding: 4px 3px 2px;
    }
    .love.targeting .playing-card :global(.ll-card.hand .power-label) { font-size: 6px; }
    .love.targeting .playing-card :global(.ll-card.hand .power-panel p) {
      display: -webkit-box;
      overflow: hidden;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      font-size: 8px;
      line-height: 1.2;
    }
    .love.targeting .playing-card :global(.ll-card.hand .card-hint),
    .love.targeting .playing-card :global(.ll-card.hand .deck-count) { display: none; }
    .love.targeting .action-panel {
      grid-template-columns: minmax(0,1fr) auto;
      align-items: center;
      gap: 6px;
      margin: 0;
      padding: 7px;
      border: 0;
      border-radius: 0 0 10px 10px;
      background: linear-gradient(180deg,rgba(9,39,31,.96),#08271ffb);
    }
    .love.targeting .target-hint { grid-column: 1/-1; font-size: 9px; }
    .love.targeting .guess-picker { min-width: 0; gap: 3px; font-size: 9px; }
    .love.targeting .guess-picker select { padding: 8px 9px; font-size: 11px; }
    .love.targeting .play-button {
      width: auto;
      min-width: 112px;
      min-height: 40px;
      padding: 9px 12px;
      white-space: nowrap;
    }
  }

    .love .player-card { grid-template-columns:34px minmax(0,1fr) auto 22px; min-width:0; }
  .love .player-card.target-choice,.love .player-card.target-selected { border:1px solid rgba(230,199,125,.65); border-radius:9px; }
  .love .player-card.target-choice { background:rgba(15,48,35,.96); }
  .love .player-card.target-selected { background:linear-gradient(145deg,#345b42,#1a3e2e); }
  .love .player-card .player-info { grid-column:2; grid-row:1; }
  .love .player-card .token-count { grid-column:3; grid-row:1; }
  .love .player-card .hidden-card,.love .player-card .eliminated-mark { position:relative; inset:auto; grid-column:4; grid-row:1; justify-self:end; }
  .love .player-card .hidden-card { width:17px; height:22px; }
  .love .player-card .eliminated-mark { font-size:18px; }
  .love .player-card.protected:after { content:none; }
  .love .player-card .known-card { grid-column:2/5; grid-row:2; min-width:0; }
  .love .guide-interaction-hint { color:#e3c77f!important; }
  .love .guide-footer button { background:#315d42; color:#fff3d4; }
  @media(max-width:600px) {
    .love .player-card,.love.targeting .player-card { grid-template-columns:27px minmax(0,1fr) auto 16px; gap:5px; }
    .love .player-card .player-avatar { grid-column:1; grid-row:1; }
    .love .player-card .player-info { grid-column:2; grid-row:1; }
    .love .player-card .token-count { grid-column:3; grid-row:1; }
    .love .player-card .hidden-card,.love .player-card .eliminated-mark { grid-column:4; grid-row:1; }
    .love .player-card .hidden-card { width:13px; height:18px; }
    .love .player-card .known-card { grid-column:2/5; grid-row:2; }
  }
  .love .final-hands { display:grid; gap:9px; margin:14px 0 8px; text-align:left; }
  .love .final-hands-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(112px,1fr)); gap:8px; }
  .love .final-hand { min-width:0; display:grid; gap:6px; padding:8px; background:rgba(255,255,255,.045); border-bottom:1px solid rgba(226,199,127,.2); }
  .love .final-hand.final-winner { background:rgba(226,199,127,.09); border-bottom-color:#e6c77d; }
  .love .final-hand-player { display:grid; gap:2px; min-width:0; }
  .love .final-hand-player strong { overflow:hidden; color:#36533e; font-size:12px; text-overflow:ellipsis; white-space:nowrap; }
  .love .final-hand-player span { color:#80683b; font-size:9px; font-weight:800; }
  .love .final-card-label { color:#b9c7aa; font-size:8px; font-weight:800; letter-spacing:.04em; text-transform:uppercase; }
  .love .final-hand :global(.ll-card.compact) { min-height:84px; }
  .love .result-card-note { margin:8px 0; color:#c2cbb2; font-size:11px; }
  @media(max-width:600px){.love.targeting .player-card{padding-left:28px}}
  /* The target state belongs to the whole player tile, not only its inner button. */
  .love .player-entry.target-choice {
    cursor: pointer;
    border-color: rgba(230,199,125,.65);
    background: linear-gradient(145deg,rgba(35,76,53,.98),rgba(17,48,35,.98));
  }
  .love .player-entry.target-selected {
    border-color: #e6c77d;
    background: linear-gradient(145deg,#456b4b,#284d39);
    box-shadow: inset 0 0 0 1px rgba(230,199,125,.45), 0 5px 14px rgba(0,0,0,.16);
  }
  .love .player-entry.target-choice .player-card,
  .love .player-entry.target-selected .player-card {
    border: 0 !important;
    border-radius: 0;
    background: transparent !important;
    box-shadow: none !important;
  }

  /* Keep the action overlay anchored to the exact rendered card bounds. */
  .love .playing-card {
    position: relative;
    aspect-ratio: .69;
    min-height: 0;
    height: auto;
  }
  .love .playing-card-face {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    min-height: 0;
    padding: 0;
  }
  .love .playing-card :global(.ll-card.hand) {
    width: 100%;
    height: 100%;
    aspect-ratio: auto;
  }
  @media (max-width: 600px) {
    .love.targeting .playing-card {
      aspect-ratio: auto;
      height: clamp(185px, 28dvh, 220px);
    }
  }


  /* Improve small-screen readability without changing the game layout. */
  .love .player-info strong { color:#fff2d5; font-size:13px; }
  .love .player-info small { color:#d5ddc8; font-size:11px; line-height:1.35; }
  .love .known-card { color:#e4e9d8; font-size:11px; }
  .love .token-count { color:#f5e8c8; font-size:13px; }
  .love .section-heading .eyebrow { color:#e4cf91; }
  .love .hand-count { font-size:12px; }
  .love .target-hint,.love .guess-picker { color:#f0e5c7; font-size:12px; line-height:1.4; }
  .love .event-toast p { color:#fff4dc; font-size:14px; line-height:1.45; }
  .love .turn-clock-heading strong { color:#fff0cc; font-size:12px; }
  .love .turn-clock-heading small { color:#e1e6d6; font-size:11px; }
  .love .player-entry.target-choice,
  .love .player-entry.target-selected { border-width:2px; }
  @media(max-width:600px) {
    .love.targeting .player-info strong { font-size:12px; }
    .love.targeting .player-info small { font-size:10px; }
    .love.targeting .token-count { font-size:12px; }
    .love .player-turn-clock .turn-clock-heading strong { font-size:11px; }
    .love .player-turn-clock .turn-clock-heading small { font-size:10px; }
  }


  /* Notifications are portaled to body, then centered against the actual viewport. */
  .event-toast {
    position: fixed;
    top: 50%;
    left: 50%;
    right: auto;
    bottom: auto;
    z-index: 90;
    box-sizing: border-box;
    width: min(520px, calc(100vw - 32px));
    max-width: calc(100vw - 32px);
    min-height: 54px;
    margin: 0;
    padding: 11px 12px;
    transform: translate(-50%, -50%);
    border-color: rgba(230,199,125,.65);
    background: #102f23;
    box-shadow: 0 12px 32px rgba(0,0,0,.38), 0 0 0 1px rgba(230,199,125,.12);
    color: #fff4d8;
    pointer-events: auto;
    animation: toast-center-in .2s cubic-bezier(.2,.8,.2,1) both;
  }
  .event-toast p { flex: 1; min-width: 0; margin: 0; color: #fff4d8; font-size: 13px; font-weight: 650; line-height: 1.45; overflow-wrap: anywhere; }
  .event-toast.toast-danger { border-color: #d79a87; background: #492d2a; color: #fff0e7; }
  .event-toast.toast-danger p { color: #fff0e7; }
  .event-toast.toast-success { border-color: #e4ce8d; background: #3d452b; color: #fff5d8; }
  .event-toast.toast-success p { color: #fff5d8; }
  .toast-dismiss { display: grid; place-items: center; flex: none; width: 30px; height: 30px; border: 1px solid rgba(255,244,216,.3); border-radius: 8px; background: rgba(255,255,255,.08); color: #fff4d8; font-size: 20px; line-height: 1; }
  .toast-dismiss:focus-visible { outline: 2px solid #f0d58f; outline-offset: 2px; }
  @keyframes toast-center-in {
    from { opacity: 0; transform: translate(-50%, calc(-50% + 8px)) scale(.98); }
    to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
  }
  .love .player-entry.out { position: relative; isolation: isolate; opacity: .76; filter: grayscale(1); }
  .love .player-entry.out::after {
    content: 'ÉCARTÉ';
    position: absolute;
    z-index: 5;
    top: 50%;
    left: -12%;
    display: grid;
    place-items: center;
    width: 124%;
    min-height: 21px;
    transform: translateY(-50%) rotate(-8deg);
    border-top: 1px solid rgba(255,230,218,.75);
    border-bottom: 1px solid rgba(255,230,218,.75);
    background: rgba(139,57,48,.88);
    box-shadow: 0 2px 7px rgba(0,0,0,.24);
    color: #fff0e7;
    font-size: 10px;
    font-weight: 950;
    letter-spacing: .2em;
    text-align: center;
    pointer-events: none;
  }
  .love .player-entry.out .player-info strong { color: #c1c5b7; text-decoration: line-through; text-decoration-color: #d49b83; text-decoration-thickness: 1.5px; }
  .love .player-entry.out .player-info small,
  .love .player-entry.out .token-count { color: #aeb5a7; }
  .love .player-entry.out .player-avatar { background: #555d50; color: #d0d2c7; }
  .love .player-entry.out .eliminated-mark { color: #e1a08b; font-weight: 900; }
  .love .final-hand.out { filter: grayscale(1); opacity: .68; }
  .love .final-hand.out .final-hand-player strong { color: #aeb5a7; text-decoration: line-through; text-decoration-color: #c58f7c; text-decoration-thickness: 1.5px; }
  @media (max-width: 600px) {
    .event-toast { width: min(520px, calc(100vw - 32px)); max-width: calc(100vw - 32px); }
    .event-toast p { font-size: 12px; }
  }

  /* Private turns are deliberately a single full-screen game surface. */
  .love .private-handoff,
  .love .private-turn-screen {
    position: fixed;
    z-index: 55;
    inset: 0;
    box-sizing: border-box;
    width: 100vw;
    height: 100dvh;
    min-height: 100dvh;
    margin: 0;
    padding: max(24px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(18px, env(safe-area-inset-left));
    overflow-y: auto;
    overscroll-behavior: contain;
    background:
      radial-gradient(ellipse at 50% 0%, rgba(196,160,91,.18), transparent 48%),
      linear-gradient(160deg,#102b21 0%,#0b211a 58%,#081a15 100%);
    color: #eee8d5;
  }
  .love .private-handoff {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: clamp(12px, 2.5vh, 22px);
    text-align: center;
    animation: fade-in .2s ease-out;
  }
  .love .handoff-emblem {
    display: grid;
    place-items: center;
    width: 64px;
    height: 64px;
    color: #e6c77d;
    font-size: 44px;
  }
  .love .private-handoff h2 {
    margin: 0;
    color: #f2e7c8;
    font-family: Georgia,serif;
    font-size: clamp(27px, 6vw, 42px);
    font-weight: 500;
  }
  .love .handoff-player {
    margin: 0;
    color: #e6c77d;
    font-family: Georgia,serif;
    font-size: clamp(34px, 8vw, 58px);
    font-weight: 700;
  }
  .love .handoff-caption {
    max-width: 340px;
    margin: 0;
    color: #c2cbb2;
    font-size: 14px;
    line-height: 1.55;
  }
  .love .private-handoff .play-button {
    width: min(100%, 340px);
    min-height: 54px;
    margin-top: 12px;
    border-radius: 12px;
    font-size: 15px;
  }
  .love .private-turn-screen {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: clamp(14px, 3vh, 28px);
    animation: fade-in .2s ease-out;
  }
  .love .private-turn-screen .section-heading {
    width: min(100%, 760px);
    margin: 0 auto;
    align-items: center;
  }
  .love .private-turn-screen .section-heading h2 {
    margin-top: 5px;
    color: #f2e7c8;
    font-size: clamp(25px, 5vw, 38px);
  }
  .love .private-turn-hint {
    margin: 7px 0 0;
    color: #c2cbb2;
    font-size: 12px;
  }
  .love .private-turn-screen .hand {
    width: min(100%, 760px);
    margin: 0 auto;
    align-items: stretch;
    gap: clamp(12px, 3vw, 24px);
  }
  .love .private-turn-screen .playing-card {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    justify-content: flex-start;
    min-height: 0;
    padding: 0;
    overflow: visible;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
  }
  .love .private-turn-screen .playing-card-face {
    display: block;
    flex: 1 1 auto;
    min-height: 0;
    padding: 0;
    overflow: visible;
  }
  .love .private-turn-screen .playing-card-face :global(.ll-card.hand) {
    width: 100%;
    max-width: 320px;
    margin: 0 auto;
    aspect-ratio: .68;
  }
  /* Desktop keeps the action attached to the selected card; mobile moves it below. */
  .love .private-turn-screen .playing-card.selected .ll-card.hand {
    padding-bottom: 92px !important;
  }
  .love .private-turn-screen .playing-card.selected .ll-card.hand .power-panel {
    visibility: hidden !important;
  }
  .love .private-turn-screen .playing-card .action-panel {
    position: absolute !important;
    z-index: 4;
    right: 7px;
    bottom: 7px;
    left: 7px;
    width: auto;
    max-width: none;
    margin: 0;
    padding: 8px 7px 6px;
    border: 0;
    border-top: 1px solid rgba(230,199,125,.45);
    border-radius: 0 0 10px 10px;
    background: linear-gradient(180deg,rgba(9,39,31,.96),#08271ffb);
    gap: 10px;
  }
  .love .private-turn-screen .playing-card .action-panel .play-button {
    width: 100%;
    min-height: 48px;
    padding: 11px 14px;
    border-radius: 12px;
    font-size: 14px;
  }
  .love .private-turn-screen .target-picker {
    gap: 8px;
  }
  .love .private-turn-screen .target-hint {
    color: #d7d0b8;
    font-size: 12px;
  }
  .love .private-turn-screen .target-options {
    gap: 8px;
  }
  .love .private-turn-screen .target-options button {
    flex: 1 1 auto;
    min-height: 44px;
    padding: 9px 12px;
    border-color: rgba(226,199,127,.4);
    border-radius: 10px;
    background: rgba(255,255,255,.07);
    color: #f2e7c8;
    font-size: 13px;
  }
  .love .private-turn-screen .target-options button.chosen {
    border-color: #e6c77d;
    background: rgba(230,199,125,.2);
    color: #fff2cc;
  }
  .love .private-turn-screen .guess-picker {
    color: #e3d8b6;
    font-size: 12px;
  }
  .love .private-turn-screen .guess-picker select {
    min-height: 44px;
    font-size: 14px;
  }
  .love .private-turn-screen .rule-hint {
    width: min(100%, 760px);
    margin: 0 auto;
    background: transparent;
    color: #d8c99e;
  }
  .love .private-turn-screen button:focus-visible {
    outline: 3px solid #f1d27b;
    outline-offset: 4px;
  }
  @media (max-width: 600px) {
    .love .private-turn-screen .playing-card {
      display: flex;
      height: auto;
    }
    .love .private-turn-screen .playing-card-face {
      position: relative;
      inset: auto;
      flex: none;
      width: 100%;
      height: clamp(225px, 32dvh, 255px);
    }
    .love .private-turn-screen .playing-card-face :global(.ll-card.hand) {
      aspect-ratio: .60;
    }
    .love .private-turn-screen .playing-card-face :global(.ll-card.hand .name-ribbon) {
      min-height: 27px;
      padding-top: 4px;
      padding-bottom: 4px;
    }
    .love .private-turn-screen .playing-card-face :global(.ll-card.hand .power-panel) {
      min-height: 48px;
      gap: 3px;
      padding: 5px 5px 3px;
    }
    .love .private-turn-screen .playing-card-face :global(.ll-card.hand .power-panel p) {
      font-size: 9px;
      line-height: 1.25;
    }
    .love .private-turn-screen .playing-card.selected .ll-card.hand {
      padding-bottom: 0 !important;
    }
    .love .private-turn-screen .playing-card.selected .ll-card.hand .power-panel {
      visibility: visible !important;
    }
    .love .private-turn-screen .playing-card .action-panel {
      position: relative !important;
      inset: auto;
      z-index: 2;
      width: 100%;
      max-width: 320px;
      margin: 10px auto 0;
      padding: 0;
      border: 0;
      border-radius: 0;
      background: transparent;
    }
  }
  @media (max-height: 650px) {
    .love .private-turn-screen {
      justify-content: flex-start;
      gap: 10px;
    }
    .love .private-turn-screen .playing-card-face :global(.ll-card.hand) {
      max-width: min(100%, calc(46dvh * .69));
      max-height: 46dvh;
    }
    .love .private-turn-screen .playing-card .action-panel {
      max-width: min(100%, calc(46dvh * .69));
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .love .private-handoff,
    .love .private-turn-screen {
      animation: none;
    }
  }

</style>