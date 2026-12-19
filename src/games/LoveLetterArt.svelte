<script>
  let { type = 'princess', compact = false } = $props();

  const cards = {
    guard: { name: 'Éclaireur', src: '/assets/love-letter/guard.webp' },
    priest: { name: 'Sage', src: '/assets/love-letter/priest.webp' },
    baron: { name: 'Duelliste', src: '/assets/love-letter/baron.webp' },
    handmaid: { name: 'Gardienne', src: '/assets/love-letter/handmaid.webp' },
    prince: { name: 'Messagère', src: '/assets/love-letter/prince.webp' },
    king: { name: 'Régent', src: '/assets/love-letter/king.webp' },
    countess: { name: 'Conseillère', src: '/assets/love-letter/countess.webp' },
    princess: { name: 'Héritière', src: '/assets/love-letter/princess.webp' }
  };
  const card = $derived(cards[type] ?? cards.princess);
  const imageSrc = $derived(import.meta.env.BASE_URL + card.src.replace(/^\\//, ''));
  const imageFailed = $derived(failedSrc === card.src);
  let failedSrc = $state(null);
  const fallbackIcons = { guard: '✦', priest: '☼', baron: '⚔', handmaid: '❀', prince: '✉', king: '♛', countess: '❧', princess: '✿' };
  function handleImageError() { failedSrc = card.src; }
</script>

{#if imageFailed}
  <div class="portrait-fallback" class:compact role="img" aria-label="Illustration de {card.name}">
    <span aria-hidden="true">{fallbackIcons[type] ?? '✿'}</span>
    <small>{card.name}</small>
  </div>
{:else}
  <img class:compact src={imageSrc} alt={card.name} loading="lazy" decoding="async" onerror={handleImageError} />
{/if}

<style>
  img {
    display: block;
    width: 100%;
    height: auto;
    max-height: 100%;
    object-fit: contain;
  }

  img.compact {
    width: auto;
    max-width: 100%;
    max-height: 72px;
    margin-inline: auto;
  }

  .portrait-fallback {
    display: grid;
    width: 100%;
    height: 100%;
    min-height: 0;
    align-content: center;
    justify-items: center;
    gap: 8px;
    overflow: hidden;
    background:
      radial-gradient(circle at 50% 34%, rgba(231,199,121,.32), transparent 38%),
      linear-gradient(145deg,#244f39,#0b281e);
    color: #f0d58f;
  }
  .portrait-fallback span { font: 64px/1 Georgia,serif; text-shadow: 0 4px 18px #0008; }
  .portrait-fallback small { color:#f5e8c5; font:700 11px/1.2 Georgia,serif; letter-spacing:.12em; text-transform:uppercase; }
  .portrait-fallback.compact { width:38px; height:48px; min-height:48px; flex:0 0 38px; border-radius:4px; }
  .portrait-fallback.compact span { font-size:24px; }
  .portrait-fallback.compact small { display:none; }
  @media(prefers-reduced-motion:reduce){.portrait-fallback{transition:none}}

</style>
