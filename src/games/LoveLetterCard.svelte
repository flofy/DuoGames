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
</script>

<article class="ll-card" class:rare={card.value >= 6} class:selected class:locked class:gallery={variant === 'gallery'} class:hand={variant === 'hand'} class:zoom={variant === 'zoom'} class:reveal={variant === 'reveal'} class:spotlight={variant === 'spotlight'} class:compact={variant === 'compact'} aria-label="{card.name}, valeur {card.value}. {card.description}">
  <span class="index index-left">{card.value}</span>
  <span class="index index-right">{card.value}</span>
  <div class="portrait"><LoveLetterArt {type} /></div>
  <div class="name-ribbon"><span>{card.name}</span></div>
  <div class="power-panel">
    <span class="power-label">POUVOIR · {card.count} {card.count === 1 ? 'CARTE' : 'CARTES'}</span>
    <p>{card.description}</p>
    {#if count !== null}<span class="deck-count">×{count} dans le paquet</span>{/if}
    {#if hint}<span class="card-hint">{hint}</span>{/if}
  </div>
  <span class="card-mark">LOVE <i>✧</i> LETTER</span>
</article>

<style>
  .ll-card {
    --gold: #e8c66f;
    --gold-soft: #f5df9b;
    --forest: #092d23;
    --forest-mid: #164333;
    position: relative;
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto auto auto;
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
    z-index: 4;
    top: 10px;
    display: grid;
    place-items: center;
    width: 30px;
    height: 34px;
    border: 1px solid var(--gold);
    border-radius: 50%;
    background: #09271f;
    color: #fff0c1;
    font: 800 21px/1 Georgia, serif;
    box-shadow: 0 2px 6px #041b1480;
  }
  .index-left { left: 10px; }
  .index-right { right: 10px; }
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
    object-position: center 28%;
    filter: saturate(.94) contrast(1.02);
  }
  .name-ribbon {
    position: relative;
    z-index: 2;
    z-index: 2;
    display: grid;
    place-items: center;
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
  .power-panel {
    position: relative;
    z-index: 2;
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 5px;
    min-height: 65px;
    padding: 7px 4px 3px;
    color: #fff1d2;
  }
  .power-label {
    color: #e6c66e;
    font: 800 7px/1.1 system-ui, sans-serif;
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
    font: 700 8px/1 system-ui, sans-serif;
  }
  .card-hint {
    color: #d7dcb9;
    font: 800 7px/1 system-ui, sans-serif;
    letter-spacing: .1em;
    text-transform: uppercase;
  }
  .card-mark {
    position: relative;
    z-index: 2;
    padding-top: 3px;
    color: #e9c66c;
    font: 800 7px/1 Georgia, serif;
    letter-spacing: .2em;
  }
  .card-mark i { color: #9cb77c; font-style: normal; }
  .ll-card.rare { border-color: #f3d88e; box-shadow: inset 0 0 0 2px #fff2bf70, inset 0 0 0 5px #d5aa51, 0 8px 18px #041b14a0; }
  .ll-card.selected { box-shadow: inset 0 0 0 2px #fff3c9, inset 0 0 0 5px #f4d57d, 0 0 0 3px #f4d57d66, 0 12px 24px #041b14b8; transform: translateY(-4px); }
  .ll-card.locked { filter: grayscale(.65); opacity: .48; }
  .ll-card.gallery { aspect-ratio: .72; padding: 7px; border-radius: 13px; }
  .ll-card.gallery .index { top: 8px; width: 25px; height: 29px; font-size: 17px; }
  .ll-card.gallery .name-ribbon { min-height: 27px; font-size: clamp(9px, 1.7vw, 12px); }
  .ll-card.gallery .power-panel { min-height: 58px; gap: 4px; padding-top: 5px; }
  .ll-card.gallery .power-label { font-size: 6px; }
  .ll-card.gallery .power-panel p { font-size: clamp(7px, 1.35vw, 9px); }
  .ll-card.gallery .card-mark { font-size: 6px; }
  .ll-card.zoom { width: min(100%, 340px); aspect-ratio: .68; padding: 12px; border-radius: 22px; }
  .ll-card.zoom .index { top: 15px; width: 39px; height: 44px; font-size: 28px; }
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
  .ll-card.spotlight .index { width: 26px; height: 29px; font-size: 17px; }
  .ll-card.spotlight .name-ribbon { min-height: 25px; font-size: 10px; }
  .ll-card.spotlight .power-panel { min-height: 47px; }
  .ll-card.spotlight .power-label { font-size: 5px; }
  .ll-card.spotlight .power-panel p { font-size: 7px; }
  .ll-card.spotlight .card-mark { display: none; }
  .ll-card.compact { display: flex; align-items: center; gap: 9px; width: 100%; aspect-ratio: auto; min-height: 58px; padding: 5px; border-radius: 9px; text-align: left; }
  .ll-card.compact::before,.ll-card.compact::after,.ll-card.compact .index,.ll-card.compact .power-panel,.ll-card.compact .card-mark { display: none; }
  .ll-card.compact .portrait { flex: 0 0 38px; width: 38px; height: 48px; margin: 0; border-radius: 4px; }
  .ll-card.compact .name-ribbon { flex: 1; min-height: 30px; margin: 0; clip-path: none; border-radius: 4px; font-size: 11px; }
  @media (max-width: 440px) {
    .ll-card.hand .power-panel p { font-size: 8px; }
    .ll-card.hand .name-ribbon { font-size: 10px; }
    .ll-card.gallery .power-panel p { font-size: 7px; }
  }
  @media (prefers-reduced-motion: reduce) { .ll-card { transition: none; } }
</style>