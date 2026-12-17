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
</script>

<img class:compact src={card.src} alt={card.name} loading="lazy" decoding="async" />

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
</style>
