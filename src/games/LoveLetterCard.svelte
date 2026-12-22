<script>
  import LoveLetterArt from './LoveLetterArt.svelte';
  import { CARD_INFO } from '../lib/loveLetter.js';

  let {
    type = 'princess',
    info = null,
    variant = 'hand',
    count = null,
    hint = '',
    selected = false,
    locked = false
  } = $props();

  const card = $derived(info ?? CARD_INFO[type] ?? CARD_INFO.princess);
  const cardIcons = { guard: '✦', priest: '☼', baron: '⚔', handmaid: '❀', prince: '✉', king: '♛', countess: '❧', princess: '✿' };
  const cardIcon = $derived(cardIcons[type] ?? '✿');
</script>

<article class="ll-card" class:rare={card.value >= 6} class:selected class:locked class:gallery={variant === 'gallery'} class:hand={variant === 'hand'} class:zoom={variant === 'zoom'} class:reveal={variant === 'reveal'} class:spotlight={variant === 'spotlight'} class:compact={variant === 'compact'} aria-label="{card.name}, valeur {card.value}. {card.description}">
  <span class="index index-left">{card.value}</span>
  <span class="card-emblem card-emblem-top" aria-hidden="true">{cardIcon}</span>
  <svg class="arabesque corner-tl" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 44C4 22 9 8 29 5C19 11 17 18 21 24C26 19 32 17 43 19C34 22 29 28 29 37C26 30 21 29 16 32C12 35 10 40 10 44M5 31C11 26 13 19 12 12M18 7C15 12 15 16 18 20M29 5C32 9 37 11 43 10"/><path d="M8 44C8 27 14 15 28 10"/></svg>
  <svg class="arabesque corner-tr" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 44C4 22 9 8 29 5C19 11 17 18 21 24C26 19 32 17 43 19C34 22 29 28 29 37C26 30 21 29 16 32C12 35 10 40 10 44M5 31C11 26 13 19 12 12M18 7C15 12 15 16 18 20M29 5C32 9 37 11 43 10"/><path d="M8 44C8 27 14 15 28 10"/></svg>
  <svg class="arabesque corner-bl" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 44C4 22 9 8 29 5C19 11 17 18 21 24C26 19 32 17 43 19C34 22 29 28 29 37C26 30 21 29 16 32C12 35 10 40 10 44M5 31C11 26 13 19 12 12M18 7C15 12 15 16 18 20M29 5C32 9 37 11 43 10"/><path d="M8 44C8 27 14 15 28 10"/></svg>
  <svg class="arabesque corner-br" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 44C4 22 9 8 29 5C19 11 17 18 21 24C26 19 32 17 43 19C34 22 29 28 29 37C26 30 21 29 16 32C12 35 10 40 10 44M5 31C11 26 13 19 12 12M18 7C15 12 15 16 18 20M29 5C32 9 37 11 43 10"/><path d="M8 44C8 27 14 15 28 10"/></svg>
  <div class="portrait"><LoveLetterArt {type} /></div>
  <div class="name-ribbon"><span>{card.name}</span></div>
  <div class="power-panel">
    <span class="power-label">POUVOIR</span>
    <p>{card.description}</p>
    {#if count !== null}<span class="deck-count">×{count} dans le paquet</span>{/if}
    {#if hint}<span class="card-hint">{hint}</span>{/if}
  </div>
</article>

<style>
  .ll-card {
    --gold: #e8c66f;
    --gold-soft: #f5df9b;
    --forest: #092d23;
    --forest-mid: #164333;
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto;
    align-items: stretch;
    width: 100%;
    min-width: 0;
    aspect-ratio: 0.69;
    overflow: hidden;
    padding: 8px;
    border: 2px solid var(--gold);
    border-radius: 17px;
    background: linear-gradient(145deg, #123f30, #08271f 72%);
    box-shadow: inset 0 0 0 2px #fff0b54a, inset 0 0 0 5px #b58b3d, 0 8px 18px #041b14a0;
    color: #fff3d4;
    text-align: center;
    isolation: isolate;
  }
  .ll-card::before {
    position: absolute;
    z-index: 1;
    inset: 5px;
    border: 1px solid #e8c66f9c;
    border-radius: 11px;
    content: '';
    pointer-events: none;
  }
  .ll-card::after {
    position: absolute;
    z-index: 3;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(ellipse at 50% 20%, #f6d98714, transparent 60%);
    content: '';
    pointer-events: none;
  }
  .index {
    position: absolute;
    z-index: 5;
    top: 12px;
    display: grid;
    place-items: center;
    width: 27px;
    height: 31px;
    border: 1px solid var(--gold-soft);
    border-radius: 50% 50% 46% 46%;
    background: #09271ff2;
    color: #fff0c1;
    font: 800 19px/1 Georgia, serif;
    box-shadow: 0 1px 5px #041b1480, inset 0 0 0 2px #e8c66f35;
  }
  .index-left { top: 12px; left: 12px; }
  .card-emblem-top {
    position: absolute;
    z-index: 6;
    top: 12px;
    right: 12px;
    width: 27px;
    height: 31px;
    border-color: var(--gold-soft);
    background: #09271ff2;
    color: #fff0c1;
    font-size: 18px;
    box-shadow: 0 1px 5px #041b1480, inset 0 0 0 2px #e8c66f35;
  }
  .arabesque {
    position: absolute;
    z-index: 3;
    width: 48px;
    height: 48px;
    fill: none;
    stroke: #e8c66f;
    stroke-width: 1.15;
    stroke-linecap: round;
    stroke-linejoin: round;
    opacity: .48;
    pointer-events: none;
    filter: drop-shadow(0 1px 1px #041b14);
  }
  .corner-tl { top: 4px; left: 4px; }
  .corner-tr { top: 4px; right: 4px; transform: scaleX(-1); }
  .corner-bl { bottom: 4px; left: 4px; transform: scaleY(-1); }
  .corner-br { right: 4px; bottom: 4px; transform: scale(-1); }
  .corner-bl, .corner-br { z-index: 1; }
  .portrait {
    position: relative;
    z-index: 2;
    min-height: 0;
    overflow: hidden;
    margin: -1px -1px 0;
    border-radius: 10px 10px 3px 3px;
    background: #244b36;
  }
  .portrait :global(img) {
    display: block;
    width: 100%;
    height: 100%;
    min-height: 100%;
    object-fit: cover;
    object-position: center top;
    filter: saturate(.94) contrast(1.02);
  }
  .name-ribbon {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 31px;
    margin: -1px -4px 0;
    padding: 5px 8px;
    border: 1px solid #c39b4c;
    background: linear-gradient(180deg, #fff1bd, #e8c779 55%, #c99e4c);
    clip-path: polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%);
    color: #173a2b;
    font: 800 clamp(10px, 2.2vw, 15px)/1.05 Georgia, serif;
    text-transform: uppercase;
    text-shadow: 0 1px #fff8dc;
  }
  .card-emblem {
    display: inline-grid;
    flex: 0 0 20px;
    place-items: center;
    width: 20px;
    height: 20px;
    border: 1px solid #9a7536;
    border-radius: 50%;
    background: radial-gradient(circle, #fff5d5, #e0bd6c);
    color: #173a2b;
    font: 700 14px/1 Georgia, serif;
    box-shadow: inset 0 0 0 2px #fff8df;
  }
  .power-panel {
    position: relative;
    z-index: 2;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 5px;
    min-height: 65px;
    padding: 8px 7px 4px;
    border-top: 1px solid #e8c66f80;
    border-radius: 0 0 7px 7px;
    background: linear-gradient(180deg, #092d23f5, #08271ffb);
    color: #fff1d2;
  }
  .power-label {
    color: #e6c66e;
    font: 800 8px/1.1 system-ui, sans-serif;
    letter-spacing: .14em;
  }
  .power-panel p {
    max-width: 100%;
    margin: 0;
    color: #fff5df;
    font: 500 clamp(8px, 1.65vw, 11px)/1.28 Georgia, serif;
  }
  .deck-count {
    color: #e6c66e;
    font: 700 9px/1 system-ui, sans-serif;
  }
  .card-hint {
    color: #d7dcb9;
    font: 800 8px/1 system-ui, sans-serif;
    letter-spacing: .1em;
    text-transform: uppercase;
  }
  .ll-card.rare { border-color: #f3d88e; box-shadow: inset 0 0 0 2px #fff2bf70, inset 0 0 0 5px #d5aa51, 0 8px 18px #041b14a0; }
  .ll-card.selected { border-color: #fff0b5; box-shadow: inset 0 0 0 2px #fff3c9, inset 0 0 0 5px #f4d57d, 0 0 0 3px #f4d57d66, 0 12px 24px #041b14b8; }
  .ll-card.locked { filter: grayscale(.55); opacity: .62; }
  .ll-card.gallery { aspect-ratio: .72; padding: 7px; border-radius: 13px; }
  .ll-card.gallery .index { width: 23px; height: 26px; font-size: 15px; }
  .ll-card.gallery .index-left { top: 9px; left: 9px; }
  .ll-card.gallery .card-emblem-top { top: 9px; right: 9px; width: 23px; height: 26px; font-size: 15px; }
  .ll-card.gallery .arabesque { width: 39px; height: 39px; }
  .ll-card.gallery .name-ribbon { min-height: 27px; font-size: clamp(9px, 1.7vw, 12px); }
  .ll-card.gallery .power-panel { min-height: 70px; gap: 5px; padding: 7px 6px 5px; }
  .ll-card.gallery .power-label { font-size: 7px; }
  .ll-card.gallery .power-panel p { font-size: clamp(9px, 1.65vw, 11px); line-height: 1.35; }
  .ll-card.zoom { width: min(100%, 340px); aspect-ratio: .68; padding: 12px; border-radius: 22px; }
  .ll-card.zoom .index { width: 39px; height: 44px; font-size: 28px; }
  .ll-card.zoom .index-left { top: 15px; left: 15px; }
  .ll-card.zoom .card-emblem-top { top: 15px; right: 15px; width: 39px; height: 44px; font-size: 24px; }
  .ll-card.zoom .arabesque { width: 62px; height: 62px; }
  .ll-card.zoom .name-ribbon { min-height: 42px; font-size: 22px; }
  .ll-card.zoom .power-panel { min-height: 100px; gap: 9px; }
  .ll-card.zoom .power-label { font-size: 9px; }
  .ll-card.zoom .power-panel p { max-width: 270px; font-size: 14px; }
  .ll-card.zoom .deck-count { font-size: 10px; }
  .ll-card.reveal { width: min(100%, 260px); aspect-ratio: .72; padding: 10px; }
  .ll-card.reveal .name-ribbon { min-height: 35px; font-size: 17px; }
  .ll-card.reveal .power-panel { min-height: 76px; }
  .ll-card.reveal .power-panel p { font-size: 11px; }
  .ll-card.spotlight { width: 100%; aspect-ratio: .72; padding: 7px; }
  .ll-card.spotlight .index { width: 23px; height: 26px; font-size: 15px; }
  .ll-card.spotlight .index-left { top: 8px; left: 8px; }
  .ll-card.spotlight .card-emblem-top { top: 8px; right: 8px; width: 23px; height: 26px; font-size: 15px; }
  .ll-card.spotlight .arabesque { width: 38px; height: 38px; }
  .ll-card.spotlight .name-ribbon { min-height: 25px; font-size: 10px; }
  .ll-card.spotlight .power-panel { min-height: 47px; }
  .ll-card.spotlight .power-label { font-size: 5px; }
  .ll-card.spotlight .power-panel p { font-size: 7px; }
  .ll-card.compact { display: flex; align-items: center; gap: 9px; width: 100%; aspect-ratio: auto; min-height: 58px; padding: 5px; border-radius: 9px; text-align: left; }
  .ll-card.compact::before,.ll-card.compact::after,.ll-card.compact .index,.ll-card.compact .card-emblem-top,.ll-card.compact .arabesque,.ll-card.compact .power-panel { display: none; }
  .ll-card.compact .portrait { flex: 0 0 38px; width: 38px; height: 48px; margin: 0; border-radius: 4px; }
  .ll-card.compact .name-ribbon { flex: 1; min-height: 30px; margin: 0; clip-path: none; border-radius: 4px; font-size: 11px; }
  @media (max-width: 440px) {
    .ll-card.hand .power-panel p { font-size: 9px; line-height: 1.35; }
    .ll-card.hand .name-ribbon { font-size: 10px; }
    .ll-card.gallery .power-panel p { font-size: 9px; line-height: 1.35; }
  }
  @media (prefers-reduced-motion: reduce) { .ll-card { transition: none; } }

  /* Keep card copy readable in hand and gallery variants on small screens. */
  .ll-card.hand .power-label { font-size:9px; letter-spacing:.08em; }
  .ll-card.hand .power-panel p { color:#fff8e9; font-size:11px; line-height:1.4; }
  .ll-card.hand .name-ribbon { font-size:12px; }
  .ll-card.hand .card-hint { color:#f0e5c7; font-size:10px; }
  .ll-card.gallery .power-label { font-size:9px; }
  .ll-card.gallery .power-panel p { color:#fff8e9; font-size:12px; line-height:1.4; }
  .ll-card.gallery .name-ribbon { font-size:13px; }
  .ll-card.zoom .power-label { font-size:11px; }
  .ll-card.zoom .power-panel p { color:#fff8e9; font-size:15px; line-height:1.5; }
  @media(max-width:600px) {
    .ll-card.hand .power-panel p { font-size:10px; }
    .ll-card.hand .power-label { font-size:8px; }
    .ll-card.hand .name-ribbon { font-size:11px; }
    .ll-card.gallery .power-panel p { font-size:11px; }
  }

</style>